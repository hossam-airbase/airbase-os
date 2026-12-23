import unittest
from datetime import datetime, timedelta, timezone

from airbase.capital_demo import CapitalAPIError
from airbase.capital_demo_session import (
    CapitalDemoCredentials, CapitalDemoHTTPResponse,
    CapitalDemoSessionProvider,
)


class FakeClock:
    def __init__(self):
        self.value = datetime(2026, 1, 1, tzinfo=timezone.utc)

    def __call__(self):
        return self.value

    def advance(self, delta):
        self.value += delta


class FakeTransport:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def request(self, method, path, headers, payload=None):
        self.calls.append((method, path, dict(headers), payload))
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


def auth_response(account="DEMO-1", headers=None, status=200):
    return CapitalDemoHTTPResponse(status, headers or {
        "CST": "cst-secret", "X-SECURITY-TOKEN": "security-secret",
    }, {"accountId": account})


def accounts_response(account_type="CFD", status="ENABLED"):
    return CapitalDemoHTTPResponse(200, {}, {"accounts": [{
        "accountId": "DEMO-1", "accountType": account_type,
        "status": status, "currency": "USD",
    }]})


class CapitalDemoSessionProviderTests(unittest.TestCase):
    def provider(self, transport, clock=None):
        return CapitalDemoSessionProvider(
            CapitalDemoCredentials("api-key", "operator@example.test", "api-password"),
            "DEMO-1", transport, clock=clock,
        )

    def test_authenticates_with_api_key_and_custom_api_password(self):
        transport = FakeTransport([auth_response()])
        provider = self.provider(transport)
        session = provider.authenticate()
        self.assertEqual(session.active_account_id, "DEMO-1")
        method, path, headers, payload = transport.calls[0]
        self.assertEqual((method, path), ("POST", "/api/v1/session"))
        self.assertEqual(headers, {"X-CAP-API-KEY": "api-key"})
        self.assertEqual(payload, {
            "identifier": "operator@example.test",
            "password": "api-password", "encryptedPassword": False,
        })

    def test_discovers_exact_enabled_cfd_account(self):
        transport = FakeTransport([auth_response(), accounts_response()])
        provider = self.provider(transport)
        account = provider.discover_account()
        self.assertEqual(account.account_id, "DEMO-1")
        self.assertEqual(account.account_type, "CFD")
        self.assertEqual(provider.verified_account, account)
        self.assertEqual(transport.calls[1][2], {
            "CST": "cst-secret", "X-SECURITY-TOKEN": "security-secret",
        })

    def test_rejects_active_account_mismatch_before_discovery(self):
        transport = FakeTransport([auth_response(account="OTHER")])
        with self.assertRaisesRegex(CapitalAPIError, "ACTIVE_ACCOUNT_MISMATCH"):
            self.provider(transport).authenticate()
        self.assertEqual(len(transport.calls), 1)

    def test_rejects_non_cfd_or_disabled_account(self):
        for response in (accounts_response("SPREADBET"), accounts_response(status="DISABLED")):
            provider = self.provider(FakeTransport([auth_response(), response]))
            with self.assertRaisesRegex(CapitalAPIError, "NOT_ENABLED_CFD"):
                provider.discover_account()

    def test_missing_session_headers_fail_closed(self):
        provider = self.provider(FakeTransport([auth_response(headers={})]))
        with self.assertRaisesRegex(CapitalAPIError, "HEADERS_MISSING"):
            provider.authenticate()

    def test_idle_session_is_recreated_before_ten_minute_boundary(self):
        clock = FakeClock()
        transport = FakeTransport([auth_response(), auth_response()])
        provider = self.provider(transport, clock)
        first = provider.authenticate()
        clock.advance(timedelta(minutes=9))
        second = provider.authenticate()
        self.assertNotEqual(first.cst, second.cst)
        self.assertEqual(len(transport.calls), 2)

    def test_recent_session_is_reused(self):
        transport = FakeTransport([auth_response()])
        provider = self.provider(transport)
        provider.authenticate()
        provider.authenticate()
        self.assertEqual(len(transport.calls), 1)

    def test_empty_credentials_rejected(self):
        with self.assertRaises(ValueError):
            CapitalDemoCredentials("", "id", "password")


if __name__ == "__main__":
    unittest.main()

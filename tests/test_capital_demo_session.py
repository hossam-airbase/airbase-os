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


def auth_response(account="DEMO-1", headers=None, status=200, token_suffix=""):
    # An explicitly empty mapping models missing broker headers; only None
    # selects the normal successful response.
    response_headers = ({
        "CST": f"cst-secret{token_suffix}",
        "X-SECURITY-TOKEN": f"security-secret{token_suffix}",
    } if headers is None else headers)
    return CapitalDemoHTTPResponse(status, response_headers, {"accountId": account})


def active_session_response(account="DEMO-1"):
    return CapitalDemoHTTPResponse(200, {}, {"accountId": account})


def accounts_response(account_type="CFD", status="ENABLED"):
    return CapitalDemoHTTPResponse(200, {}, {"accounts": [{
        "accountId": "DEMO-1", "accountType": account_type,
        "status": status, "currency": "USD",
    }]})


class CapitalDemoSessionProviderTests(unittest.TestCase):
    def provider(self, transport, clock=None):
        return CapitalDemoSessionProvider(
            CapitalDemoCredentials("api-key", "operator@example.test", "api-password"),
            transport, clock=clock,
        )

    def test_authenticates_with_api_key_and_custom_api_password(self):
        transport = FakeTransport([auth_response()])
        provider = self.provider(transport)
        session = provider.authenticate()
        self.assertIsNone(session.active_account_id)
        method, path, headers, payload = transport.calls[0]
        self.assertEqual((method, path), ("POST", "/api/v1/session"))
        self.assertEqual(headers, {"X-CAP-API-KEY": "api-key"})
        self.assertEqual(payload, {
            "identifier": "operator@example.test",
            "password": "api-password", "encryptedPassword": False,
        })

    def test_discovers_exact_enabled_cfd_account(self):
        transport = FakeTransport([auth_response(), active_session_response(), accounts_response()])
        provider = self.provider(transport)
        accounts = provider.discover_accounts()
        self.assertEqual(accounts[0].account_id, "DEMO-1")
        self.assertEqual(accounts[0].account_type, "CFD")
        self.assertIsNone(provider.verified_account)
        self.assertEqual(transport.calls[1][1], "/api/v1/session")
        self.assertEqual(transport.calls[2][1], "/api/v1/accounts")
        self.assertEqual(transport.calls[2][2], {
            "CST": "cst-secret", "X-SECURITY-TOKEN": "security-secret",
        })

    def test_discovers_primary_and_sub_accounts_without_preselection(self):
        response = CapitalDemoHTTPResponse(200, {}, {"accounts": [
            {"accountId": "DEMO-1", "accountType": "CFD",
             "status": "ENABLED", "currency": "USD"},
            {"accountId": "DEMO-2", "accountType": "CFD",
             "status": "ENABLED", "currency": "EUR"},
            {"accountId": "DEMO-3", "accountType": "SPREADBET",
             "status": "ENABLED", "currency": "GBP"},
        ]})
        transport = FakeTransport([auth_response(), active_session_response(), response])
        provider = CapitalDemoSessionProvider(
            CapitalDemoCredentials("api-key", "operator@example.test", "api-password"),
            transport,
        )
        accounts = provider.discover_accounts()
        self.assertEqual([a.account_id for a in accounts],
                         ["DEMO-1", "DEMO-2", "DEMO-3"])
        self.assertEqual(provider.active_account_id, "DEMO-1")
        self.assertIsNone(provider.verified_account)

    def test_discovery_does_not_activate_an_account(self):
        transport = FakeTransport([auth_response(), active_session_response(), accounts_response()])
        provider = self.provider(transport)
        provider.discover_accounts()
        with self.assertRaisesRegex(CapitalAPIError, "ACCOUNT_NOT_ACTIVATED"):
            provider.session_headers()
        self.assertEqual([call[1] for call in transport.calls], [
            "/api/v1/session", "/api/v1/session", "/api/v1/accounts"
        ])

    def test_user_selected_account_is_activated_and_read_back(self):
        transport = FakeTransport([
            auth_response(), active_session_response(), accounts_response(),
            CapitalDemoHTTPResponse(200, {}, {"dealingEnabled": True}),
            active_session_response(account="DEMO-1"),
        ])
        provider = self.provider(transport)
        account = provider.activate_account("DEMO-1")
        self.assertEqual(account.account_id, "DEMO-1")
        self.assertEqual(provider.verified_account, account)
        self.assertEqual(transport.calls[3][0:2], ("PUT", "/api/v1/session"))
        self.assertEqual(transport.calls[3][3], {"accountId": "DEMO-1"})
        self.assertEqual(provider.session_headers()["CST"], "cst-secret")

    def test_discovery_refresh_preserves_selection_only_when_broker_active_id_matches(self):
        two_accounts = CapitalDemoHTTPResponse(200, {}, {"accounts": [
            {"accountId": "DEMO-1", "accountType": "CFD", "status": "ENABLED", "currency": "USD"},
            {"accountId": "DEMO-2", "accountType": "CFD", "status": "ENABLED", "currency": "EUR"},
        ]})
        transport = FakeTransport([
            auth_response(), active_session_response(), two_accounts,
            CapitalDemoHTTPResponse(200, {}, {}),
            active_session_response(account="DEMO-1"),
            active_session_response(account="DEMO-1"), two_accounts,
            active_session_response(account="DEMO-2"), two_accounts,
        ])
        provider = self.provider(transport)
        selected = provider.activate_account("DEMO-1")
        provider.discover_accounts()
        self.assertEqual(provider.verified_account, selected)
        provider.discover_accounts()
        self.assertIsNone(provider.verified_account)

    def test_rejects_active_account_not_present_in_discovered_accounts(self):
        response = CapitalDemoHTTPResponse(200, {}, {"accounts": [{
            "accountId": "OTHER", "accountType": "CFD",
            "status": "ENABLED", "currency": "USD",
        }]})
        transport = FakeTransport([
            auth_response(), active_session_response(account="DEMO-1"), response
        ])
        with self.assertRaisesRegex(CapitalAPIError, "ACTIVE_ACCOUNT_NOT_LISTED"):
            self.provider(transport).discover_accounts()

    def test_disabled_account_cannot_be_activated(self):
        transport = FakeTransport([
            auth_response(), active_session_response(), accounts_response(status="DISABLED")
        ])
        with self.assertRaisesRegex(CapitalAPIError, "ACCOUNT_NOT_ENABLED"):
            self.provider(transport).activate_account("DEMO-1")

    def test_unknown_account_cannot_be_activated(self):
        transport = FakeTransport([
            auth_response(), active_session_response(), accounts_response()
        ])
        with self.assertRaisesRegex(CapitalAPIError, "ACCOUNT_NOT_UNIQUE"):
            self.provider(transport).activate_account("NOT-IN-DISCOVERY")

    def test_missing_session_headers_fail_closed(self):
        provider = self.provider(FakeTransport([auth_response(headers={})]))
        with self.assertRaisesRegex(CapitalAPIError, "HEADERS_MISSING"):
            provider.authenticate()

    def test_idle_session_is_recreated_before_ten_minute_boundary(self):
        clock = FakeClock()
        transport = FakeTransport([
            auth_response(token_suffix="-1"), auth_response(token_suffix="-2")
        ])
        provider = self.provider(transport, clock)
        first = provider.authenticate()
        clock.advance(timedelta(minutes=9))
        second = provider.authenticate()
        self.assertNotEqual(first.cst, second.cst)
        self.assertNotEqual(first.security_token, second.security_token)
        self.assertEqual(len(transport.calls), 2)



    def test_session_headers_require_reactivation_after_session_expiry(self):
        clock = FakeClock()
        transport = FakeTransport([
            auth_response(token_suffix="-1"), active_session_response(), accounts_response(),
            CapitalDemoHTTPResponse(200, {}, {"dealingEnabled": True}),
            active_session_response(account="DEMO-1"),
            auth_response(token_suffix="-2"),
        ])
        provider = self.provider(transport, clock)
        provider.activate_account("DEMO-1")
        self.assertEqual(provider.session_headers()["CST"], "cst-secret-1")
        clock.advance(timedelta(minutes=9))
        with self.assertRaisesRegex(CapitalAPIError, "ACCOUNT_NOT_ACTIVATED"):
            provider.session_headers()

    def test_concurrent_authentication_creates_only_one_session(self):
        import threading

        class CountingTransport:
            def __init__(self):
                self.calls = 0
                self.lock = threading.Lock()
                self.entered = threading.Event()
                self.release = threading.Event()

            def request(self, method, path, headers, payload=None):
                with self.lock:
                    self.calls += 1
                    self.entered.set()
                if not self.release.wait(timeout=2):
                    raise TimeoutError("test transport release timed out")
                return auth_response()

        transport = CountingTransport()
        provider = self.provider(transport)
        barrier = threading.Barrier(8)
        results = []
        errors = []

        def authenticate():
            try:
                barrier.wait(timeout=2)
                results.append(provider.authenticate())
            except Exception as exc:
                errors.append(exc)

        threads = [threading.Thread(target=authenticate) for _ in range(8)]
        for thread in threads:
            thread.start()
        self.assertTrue(transport.entered.wait(timeout=2))
        transport.release.set()
        for thread in threads:
            thread.join(timeout=2)

        self.assertFalse(errors)
        self.assertTrue(all(not thread.is_alive() for thread in threads))
        self.assertEqual(transport.calls, 1)
        self.assertEqual(len(results), 8)
        self.assertEqual(len({session.cst for session in results}), 1)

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

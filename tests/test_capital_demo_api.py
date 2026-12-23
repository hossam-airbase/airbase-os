import asyncio
import json
import unittest

from airbase.capital_demo_api import CapitalDemoAccountApi, CapitalDemoConnectionRegistry
from airbase.safety_audit import SafetyAuthorizationError


class FakeAccount:
    def __init__(self, account_id="demo-1", status="ENABLED"):
        self.account_id = account_id
        self.account_type = "CFD"
        self.status = status
        self.currency = "USD"


class FakeProvider:
    def __init__(self, credentials):
        self.credentials = credentials
        self.active_account_id = "broker-default"
        self.verified_account = None

    def authenticate(self, force=False):
        return object()

    def discover_accounts(self):
        self.verified_account = None
        return (FakeAccount(), FakeAccount("demo-2", "DISABLED"))

    def activate_account(self, account_id):
        if account_id != "demo-1":
            raise ValueError("CAPITAL_DEMO_ACCOUNT_NOT_ENABLED")
        self.active_account_id = account_id
        self.verified_account = FakeAccount(account_id)
        return self.verified_account


class FakeVerifier:
    def verify(self, token):
        if token != "valid":
            raise SafetyAuthorizationError("FIREBASE_TOKEN_INVALID_OR_REVOKED")
        return {"sub": "firebase-user-1", "auth_time": 1766000000}


def invoke(app, path, method="GET", body=None, token="valid"):
    sent = []
    raw = json.dumps(body or {}).encode()
    delivered = False

    async def receive():
        nonlocal delivered
        if delivered:
            return {"type": "http.request", "body": b"", "more_body": False}
        delivered = True
        return {"type": "http.request", "body": raw, "more_body": False}

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http", "method": method, "path": path,
        "headers": [(b"authorization", f"Bearer {token}".encode())],
    }
    asyncio.run(app(scope, receive, send))
    return sent[0]["status"], json.loads(sent[-1].get("body", b"{}"))


class CapitalDemoAccountApiTests(unittest.TestCase):
    def setUp(self):
        self.registry = CapitalDemoConnectionRegistry(provider_factory=FakeProvider)
        self.app = CapitalDemoAccountApi(FakeVerifier(), self.registry)
        self.prefix = "/api/v1/broker/capital/DEMO"

    def test_connect_authenticates_and_returns_all_accounts_without_selection(self):
        status, result = invoke(self.app, self.prefix + "/connect", "POST", {
            "api_key": "key", "identifier": "user", "api_password": "password",
        })
        self.assertEqual(status, 200)
        self.assertEqual([a["account_id"] for a in result["accounts"]], ["demo-1", "demo-2"])
        self.assertIsNone(result["selected_account_id"])
        self.assertEqual(result["broker_active_account_id"], "broker-default")

    def test_connect_rejects_missing_credentials(self):
        status, result = invoke(self.app, self.prefix + "/connect", "POST", {"api_key": "key"})
        self.assertEqual(status, 400)
        self.assertEqual(result["error"], "CAPITAL_CREDENTIALS_REQUIRED")

    def test_account_selection_requires_explicit_activation(self):
        invoke(self.app, self.prefix + "/connect", "POST", {
            "api_key": "key", "identifier": "user", "api_password": "password",
        })
        status, result = invoke(self.app, self.prefix + "/account", "PUT", {"account_id": "demo-1"})
        self.assertEqual(status, 200)
        self.assertTrue(result["verified_active"])
        self.assertEqual(result["selected_account"]["account_id"], "demo-1")

    def test_disabled_or_unknown_account_cannot_be_activated(self):
        invoke(self.app, self.prefix + "/connect", "POST", {
            "api_key": "key", "identifier": "user", "api_password": "password",
        })
        status, result = invoke(self.app, self.prefix + "/account", "PUT", {"account_id": "demo-2"})
        self.assertEqual(status, 400)
        self.assertEqual(result["error"], "CAPITAL_DEMO_ACCOUNT_NOT_ENABLED")

    def test_firebase_identity_is_required(self):
        status, result = invoke(self.app, self.prefix + "/connect", "POST", {}, token="invalid")
        self.assertEqual(status, 401)
        self.assertEqual(result["error"], "IDENTITY_TOKEN_INVALID")

    def test_connections_are_isolated_by_firebase_subject_and_disconnect_clears(self):
        invoke(self.app, self.prefix + "/connect", "POST", {
            "api_key": "key", "identifier": "user", "api_password": "password",
        })
        self.registry.disconnect("firebase-user-1")
        with self.assertRaises(LookupError):
            self.registry.discover("firebase-user-1")


if __name__ == "__main__":
    unittest.main()

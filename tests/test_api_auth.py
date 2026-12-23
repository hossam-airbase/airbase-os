import asyncio
import json
import unittest

from airbase.api_auth import AirbaseAuthenticationMiddleware, ApiAuthorizationScope
from airbase.safety_audit import AuthenticatedOperator, SafetyAuthorizationError


class FakeAuthorizer:
    def __init__(self, error=None):
        self.error = error
        self.calls = []

    def authorize(self, credential, permission, account_id, environment):
        self.calls.append((credential, permission, account_id, environment))
        if self.error:
            raise self.error
        return AuthenticatedOperator("operator-1", "issuer-1", "session-1")


def run_asgi(app, scope):
    sent = []
    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}
    async def send(message):
        sent.append(message)
    asyncio.run(app(scope, receive, send))
    return sent


def scope(path, headers=None):
    return {
        "type": "http", "method": "POST", "path": path,
        "headers": headers or [], "state": {},
    }


class ApiAuthenticationMiddlewareTests(unittest.TestCase):
    def setUp(self):
        self.authorizer = FakeAuthorizer()
        self.called = []
        async def app(scope, receive, send):
            self.called.append(scope["state"]["airbase_operator"])
            await send({"type": "http.response.start", "status": 204, "headers": []})
            await send({"type": "http.response.body", "body": b""})
        def resolver(request_scope):
            return ApiAuthorizationScope(
                "risk.kill_switch.activate", "demo-account", "DEMO"
            )
        self.app = AirbaseAuthenticationMiddleware(app, self.authorizer, resolver)

    def test_valid_bearer_attaches_verified_operator_and_scope(self):
        request = scope("/api/v1/accounts/demo-account/kill-switch", [
            (b"authorization", b"Bearer valid-token")
        ])
        sent = run_asgi(self.app, request)
        self.assertEqual(sent[0]["status"], 204)
        self.assertEqual(self.authorizer.calls, [
            ("valid-token", "risk.kill_switch.activate", "demo-account", "DEMO")
        ])
        self.assertEqual(request["state"]["airbase_environment"], "DEMO")

    def test_missing_or_wrong_auth_scheme_returns_401(self):
        for headers in ([], [(b"authorization", b"Basic abc")]):
            sent = run_asgi(self.app, scope("/api/v1/accounts/demo-account/x", headers))
            self.assertEqual(sent[0]["status"], 401)
        self.assertEqual(self.called, [])

    def test_invalid_token_or_permission_returns_403(self):
        self.authorizer.error = SafetyAuthorizationError("denied")
        sent = run_asgi(self.app, scope("/api/v1/accounts/demo-account/x", [
            (b"authorization", b"Bearer invalid")
        ]))
        self.assertEqual(sent[0]["status"], 403)
        self.assertEqual(self.called, [])

    def test_policy_resolver_failure_fails_closed_with_503(self):
        broken = AirbaseAuthenticationMiddleware(
            self.app, self.authorizer, lambda _: None
        )
        sent = run_asgi(broken, scope("/api/v1/accounts/demo-account/x", [
            (b"authorization", b"Bearer token")
        ]))
        self.assertEqual(sent[0]["status"], 503)

    def test_non_protected_route_is_not_intercepted(self):
        async def public(scope, receive, send):
            await send({"type": "http.response.start", "status": 200, "headers": []})
            await send({"type": "http.response.body", "body": b"ok"})
        app = AirbaseAuthenticationMiddleware(public, self.authorizer, lambda _: None)
        sent = run_asgi(app, scope("/health"))
        self.assertEqual(sent[0]["status"], 200)
        self.assertEqual(self.authorizer.calls, [])


if __name__ == "__main__":
    unittest.main()

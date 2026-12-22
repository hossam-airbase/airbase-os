import asyncio
import json
import unittest

from airbase.api_app import AirbaseApiApplication, create_airbase_api_app
from airbase.api_auth import ApiAuthorizationScope
from airbase.safety_audit import AuthenticatedOperator
from airbase.safety_audit import SafetyAuthorizationError


class FakeVerifier:
    def __init__(self, claims=None, error=None):
        self.claims = claims or {
            "sub": "firebase-user-1",
            "iss": "https://securetoken.google.com/airbase-os-development",
            "auth_time": 1766000000,
        }
        self.error = error
        self.tokens = []

    def verify(self, token):
        self.tokens.append(token)
        if self.error:
            raise self.error
        return self.claims


def call_asgi(app, path, method="GET", headers=None):
    sent = []

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http",
        "method": method,
        "path": path,
        "headers": headers or [],
        "state": {},
    }
    asyncio.run(app(scope, receive, send))
    status = sent[0]["status"]
    body = json.loads(sent[-1].get("body", b"{}").decode("utf-8"))
    headers_out = dict(sent[0].get("headers", []))
    return status, body, headers_out


class AirbaseApiApplicationTests(unittest.TestCase):
    def setUp(self):
        self.verifier = FakeVerifier()
        self.app = create_airbase_api_app(identity_verifier=self.verifier)

    def test_live_health_is_public_and_non_cacheable(self):
        status, body, headers = call_asgi(self.app, "/health/live")
        self.assertEqual(status, 200)
        self.assertEqual(body, {"status": "live"})
        self.assertIn(b"no-store", headers[b"cache-control"])

    def test_identity_me_verifies_bearer_and_returns_minimal_claims(self):
        status, body, headers = call_asgi(
            self.app,
            "/api/v1/identity/me",
            headers=[(b"authorization", b"Bearer valid-token")],
        )
        self.assertEqual(status, 200)
        self.assertEqual(self.verifier.tokens, ["valid-token"])
        self.assertEqual(body, {
            "authenticated": True,
            "subject": "firebase-user-1",
            "issuer": "https://securetoken.google.com/airbase-os-development",
            "auth_time": 1766000000,
            "authorization": "not_evaluated",
        })
        self.assertNotIn("email", body)
        self.assertIn(b"no-store", headers[b"cache-control"])

    def test_identity_me_rejects_missing_and_non_bearer_credentials(self):
        for headers in ([], [(b"authorization", b"Basic abc")]):
            status, body, _ = call_asgi(
                self.app, "/api/v1/identity/me", headers=headers
            )
            self.assertEqual(status, 401)
            self.assertEqual(body["error"], "AUTHENTICATION_REQUIRED")
        self.assertEqual(self.verifier.tokens, [])

    def test_invalid_token_is_unauthenticated(self):
        app = AirbaseApiApplication(
            identity_verifier=FakeVerifier(
                error=SafetyAuthorizationError("FIREBASE_TOKEN_INVALID_OR_REVOKED")
            )
        )
        status, body, _ = call_asgi(
            app, "/api/v1/identity/me",
            headers=[(b"authorization", b"Bearer expired-token")],
        )
        self.assertEqual(status, 401)
        self.assertEqual(body["error"], "IDENTITY_TOKEN_INVALID")

    def test_provider_failure_fails_closed_as_service_unavailable(self):
        class BrokenVerifier:
            def verify(self, token):
                raise RuntimeError("provider unreachable")

        app = AirbaseApiApplication(identity_verifier=BrokenVerifier())
        status, body, _ = call_asgi(
            app, "/api/v1/identity/me",
            headers=[(b"authorization", b"Bearer token")],
        )
        self.assertEqual(status, 503)
        self.assertEqual(body["error"], "IDENTITY_PROVIDER_UNAVAILABLE")

    def test_identity_endpoint_is_read_only(self):
        status, body, _ = call_asgi(
            self.app, "/api/v1/identity/me", method="POST",
            headers=[(b"authorization", b"Bearer valid-token")],
        )
        self.assertEqual(status, 405)
        self.assertEqual(body["error"], "METHOD_NOT_ALLOWED")
        self.assertEqual(self.verifier.tokens, [])

    def test_account_routes_fail_closed_when_not_composed(self):
        status, body, _ = call_asgi(self.app, "/api/v1/accounts/acct-1/DEMO")
        self.assertEqual(status, 503)
        self.assertEqual(body["error"], "ACCOUNT_API_NOT_CONFIGURED")

    def test_unknown_routes_are_not_exposed(self):
        status, body, _ = call_asgi(self.app, "/api/v1/admin/bootstrap")
        self.assertEqual(status, 404)
        self.assertEqual(body["error"], "NOT_FOUND")

    def test_factory_requires_identity_verifier(self):
        with self.assertRaises(ValueError):
            create_airbase_api_app(identity_verifier=None)


    def test_protected_account_route_uses_scoped_authorizer(self):
        class FakeAuthorizer:
            def authorize(self, credential, permission, account_id, environment):
                self.observed = (credential, permission, account_id, environment)
                return AuthenticatedOperator("uid-1", "issuer-1", "session-1")

        observed = {}
        async def account_app(scope, receive, send):
            observed.update(scope["state"])
            await send({"type": "http.response.start", "status": 200, "headers": []})
            await send({"type": "http.response.body", "body": b"ok"})

        authorizer = FakeAuthorizer()
        app = AirbaseApiApplication(
            identity_verifier=self.verifier,
            account_app=account_app,
            authorizer=authorizer,
            route_policy_resolver=lambda scope: ApiAuthorizationScope(
                "identity.account.read", "account-1", "DEMO"
            ),
        )
        status, body, _ = call_asgi(
            app,
            "/api/v1/accounts/account-1/DEMO/identity",
            headers=[(b"authorization", b"Bearer scoped-token")],
        )
        self.assertEqual(status, 200)
        self.assertEqual(authorizer.observed, (
            "scoped-token", "identity.account.read", "account-1", "DEMO"
        ))
        self.assertEqual(observed["airbase_account_id"], "account-1")
        self.assertEqual(observed["airbase_environment"], "DEMO")

    def test_lifespan_startup_and_shutdown_are_supported(self):
        async def exercise():
            app = self.app
            incoming = iter([
                {"type": "lifespan.startup"},
                {"type": "lifespan.shutdown"},
            ])
            sent = []
            async def receive():
                return next(incoming)
            async def send(message):
                sent.append(message)
            await app({"type": "lifespan"}, receive, send)
            return sent
        sent = asyncio.run(exercise())
        self.assertEqual(sent, [
            {"type": "lifespan.startup.complete"},
            {"type": "lifespan.shutdown.complete"},
        ])


if __name__ == "__main__":
    unittest.main()

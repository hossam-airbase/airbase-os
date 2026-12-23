import unittest
from datetime import datetime, timedelta, timezone

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

from airbase.oidc_authorizer import OIDCJWTAuthorizer, OIDCVerifierConfig
from airbase.safety_audit import SafetyAuthorizationError


class Revocations:
    def __init__(self, revoked=False, unavailable=False):
        self.revoked = revoked
        self.unavailable = unavailable

    def is_revoked(self, issuer, token_id, session_id):
        if self.unavailable:
            raise RuntimeError("revocation store unavailable")
        return self.revoked


class OIDCJWTAuthorizerTests(unittest.TestCase):
    def setUp(self):
        self.private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.public = self.private.public_key()
        self.config = OIDCVerifierConfig(
            issuer="https://identity.example.test/",
            audience="airbase-api",
            jwks_url="https://identity.example.test/.well-known/jwks.json",
        )

    def issue(self, **overrides):
        now = datetime.now(timezone.utc)
        claims = {
            "iss": self.config.issuer, "aud": self.config.audience,
            "sub": "operator-42", "jti": "token-1", "sid": "session-9",
            "iat": now, "exp": now + timedelta(minutes=5),
            "permissions": ["risk.kill_switch.activate"],
            "airbase_accounts": [{"account_id": "demo-1", "environment": "DEMO"}],
        }
        claims.update(overrides)
        return jwt.encode(claims, self.private, algorithm="RS256")

    def authorizer(self, revocations=None):
        return OIDCJWTAuthorizer(
            self.config, revocations or Revocations(),
            signing_key_resolver=lambda _token: self.public,
        )

    def test_valid_token_authorizes_exact_account_and_permission(self):
        actor = self.authorizer().authorize(
            self.issue(), "risk.kill_switch.activate", "demo-1", "DEMO"
        )
        self.assertEqual(actor.subject, "operator-42")
        self.assertEqual(actor.session_id, "session-9")

    def test_account_environment_and_permission_mismatches_are_denied(self):
        cases = [
            ("other", "DEMO", "risk.kill_switch.activate"),
            ("demo-1", "LIVE", "risk.kill_switch.activate"),
            ("demo-1", "DEMO", "risk.kill_switch.deactivate"),
        ]
        for account, environment, permission in cases:
            with self.subTest(account=account, environment=environment, permission=permission):
                with self.assertRaises(SafetyAuthorizationError):
                    self.authorizer().authorize(
                        self.issue(), permission, account, environment
                    )

    def test_revoked_token_is_denied(self):
        with self.assertRaisesRegex(SafetyAuthorizationError, "REVOKED"):
            self.authorizer(Revocations(revoked=True)).authorize(
                self.issue(), "risk.kill_switch.activate", "demo-1", "DEMO"
            )

    def test_revocation_store_outage_fails_closed(self):
        with self.assertRaisesRegex(SafetyAuthorizationError, "UNAVAILABLE"):
            self.authorizer(Revocations(unavailable=True)).authorize(
                self.issue(), "risk.kill_switch.activate", "demo-1", "DEMO"
            )

    def test_expired_token_is_denied(self):
        old = datetime.now(timezone.utc) - timedelta(minutes=10)
        token = self.issue(iat=old - timedelta(minutes=5), exp=old)
        with self.assertRaisesRegex(SafetyAuthorizationError, "INVALID"):
            self.authorizer().authorize(
                token, "risk.kill_switch.activate", "demo-1", "DEMO"
            )


if __name__ == "__main__":
    unittest.main()

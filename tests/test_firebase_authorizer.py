from datetime import datetime, timezone
import sys
import time
from types import ModuleType
import unittest
from unittest.mock import patch

from sqlalchemy import create_engine

from airbase.firebase_authorizer import (
    FirebaseAdminTokenVerifier,
    FirebaseProjectConfig,
    FirebaseVerificationUnavailable,
    FirebaseSafetyAuthorizer,
    SQLAlchemyOperatorGrantRepository,
    firebase_identity_metadata,
    operator_grants,
)
from airbase.safety_audit import SafetyAuthorizationError


PROJECT = FirebaseProjectConfig("airbase-dev")
ISSUER = PROJECT.issuer
SUBJECT = "firebase-user-123"


class FakeVerifier:
    def __init__(self, claims=None, error=None):
        self.claims = claims or {
            "iss": ISSUER,
            "aud": "airbase-dev",
            "sub": SUBJECT,
            "uid": SUBJECT,
            "auth_time": int(time.time()) - 60,
            "iat": int(time.time()) - 60,
            "exp": int(time.time()) + 3600,
        }
        self.error = error

    def verify(self, token):
        if self.error:
            raise self.error
        return self.claims


class FirebaseAuthorizerTests(unittest.TestCase):
    def make_authorizer(self, *, active=True, verifier=None):
        engine = create_engine("sqlite://")
        firebase_identity_metadata.create_all(engine)
        with engine.begin() as conn:
            conn.execute(operator_grants.insert().values(
                grant_id="grant-1", issuer=ISSUER, subject=SUBJECT,
                permission="risk.kill_switch.activate", account_id="demo-1",
                environment="DEMO", active=active,
                created_at=datetime.now(timezone.utc), revoked_at=None,
            ))
        return FirebaseSafetyAuthorizer(
            PROJECT, verifier or FakeVerifier(), SQLAlchemyOperatorGrantRepository(engine)
        )

    def test_firebase_token_and_server_side_grant_authorize_exact_scope(self):
        result = self.make_authorizer().authorize(
            "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
        )
        self.assertEqual(result.subject, SUBJECT)
        self.assertEqual(result.issuer, ISSUER)
        self.assertTrue(result.session_id.startswith(f"firebase:{SUBJECT}:"))

    def test_inactive_or_revoked_grant_denies(self):
        authorizer = self.make_authorizer(active=False)
        with self.assertRaisesRegex(
            SafetyAuthorizationError, "OPERATOR_ACCOUNT_PERMISSION_DENIED"
        ):
            authorizer.authorize(
                "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
            )

    def test_wrong_account_or_environment_denies(self):
        authorizer = self.make_authorizer()
        with self.assertRaises(SafetyAuthorizationError):
            authorizer.authorize(
                "signed-firebase-token", "risk.kill_switch.activate", "live-1", "LIVE"
            )

    def test_wrong_issuer_denies_even_if_verifier_returns_claims(self):
        claims = dict(FakeVerifier().claims)
        claims["iss"] = "https://attacker.invalid"
        authorizer = self.make_authorizer(verifier=FakeVerifier(claims=claims))
        with self.assertRaisesRegex(
            SafetyAuthorizationError, "FIREBASE_IDENTITY_CLAIMS_INVALID"
        ):
            authorizer.authorize(
                "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
            )

    def test_revoked_token_or_verifier_failure_denies(self):
        authorizer = self.make_authorizer(verifier=FakeVerifier(
            error=SafetyAuthorizationError("FIREBASE_TOKEN_INVALID_OR_REVOKED")
        ))
        with self.assertRaisesRegex(
            SafetyAuthorizationError, "FIREBASE_TOKEN_INVALID_OR_REVOKED"
        ):
            authorizer.authorize(
                "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
            )

    def test_grant_store_failure_fails_closed(self):
        class BrokenGrants:
            def is_authorized(self, **kwargs):
                raise RuntimeError("database unavailable")

        authorizer = FirebaseSafetyAuthorizer(PROJECT, FakeVerifier(), BrokenGrants())
        with self.assertRaisesRegex(
            SafetyAuthorizationError, "AIRBASE_GRANT_STORE_UNAVAILABLE"
        ):
            authorizer.authorize(
                "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
            )

    def test_empty_token_or_scope_denies(self):
        authorizer = self.make_authorizer()
        with self.assertRaises(SafetyAuthorizationError):
            authorizer.authorize("", "risk.kill_switch.activate", "demo-1", "DEMO")
        with self.assertRaises(SafetyAuthorizationError):
            authorizer.authorize("token", "risk.kill_switch.activate", "", "DEMO")

    def test_firebase_admin_verifier_enables_revocation_check(self):
        now = int(time.time())
        claims = {
            "iss": ISSUER, "aud": "airbase-dev", "sub": SUBJECT, "uid": SUBJECT,
            "auth_time": now - 60, "iat": now - 60, "exp": now + 300,
        }
        observed = {}

        class FakeAuth:
            @staticmethod
            def verify_id_token(token, app=None, check_revoked=False, clock_skew_seconds=0):
                observed.update(
                    token=token, app=app, check_revoked=check_revoked,
                    clock_skew_seconds=clock_skew_seconds,
                )
                return claims

        fake_module = ModuleType("firebase_admin")
        fake_module.auth = FakeAuth
        app = object()
        with patch.dict(sys.modules, {"firebase_admin": fake_module}):
            verifier = FirebaseAdminTokenVerifier(PROJECT, app=app)
            self.assertEqual(verifier.verify("firebase-token")["sub"], SUBJECT)

        self.assertEqual(observed, {
            "token": "firebase-token", "app": app,
            "check_revoked": True, "clock_skew_seconds": 30,
        })

    def test_firebase_admin_verifier_rejects_wrong_project(self):
        now = int(time.time())
        claims = {
            "iss": "https://securetoken.google.com/another-project",
            "aud": "another-project", "sub": SUBJECT, "uid": SUBJECT,
            "auth_time": now - 60, "iat": now - 60, "exp": now + 300,
        }

        class FakeAuth:
            @staticmethod
            def verify_id_token(token, app=None, check_revoked=False, clock_skew_seconds=0):
                return claims

        fake_module = ModuleType("firebase_admin")
        fake_module.auth = FakeAuth
        with patch.dict(sys.modules, {"firebase_admin": fake_module}):
            verifier = FirebaseAdminTokenVerifier(PROJECT)
            with self.assertRaisesRegex(
                SafetyAuthorizationError, "FIREBASE_REQUIRED_CLAIMS_INVALID"
            ):
                verifier.verify("firebase-token")


    def test_firebase_certificate_fetch_failure_is_infrastructure_unavailable(self):
        class CertificateFetchError(Exception):
            pass

        class FakeAuth:
            @staticmethod
            def verify_id_token(token, app=None, check_revoked=False, clock_skew_seconds=0):
                raise CertificateFetchError("certificate endpoint unavailable")

        fake_module = ModuleType("firebase_admin")
        fake_module.auth = FakeAuth
        with patch.dict(sys.modules, {"firebase_admin": fake_module}):
            verifier = FirebaseAdminTokenVerifier(PROJECT)
            with self.assertRaisesRegex(
                FirebaseVerificationUnavailable, "FIREBASE_VERIFICATION_UNAVAILABLE"
            ):
                verifier.verify("firebase-token")


if __name__ == "__main__":
    unittest.main()

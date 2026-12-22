from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine

from airbase.firebase_authorizer import (
    FirebaseProjectConfig,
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
            "auth_time": 1_797_000_000,
            "iat": 1_797_000_000,
            "exp": 1_797_003_600,
        }
        self.error = error

    def verify(self, token):
        if self.error:
            raise self.error
        return self.claims


def make_authorizer(*, active=True, verifier=None):
    engine = create_engine("sqlite://")
    firebase_identity_metadata.create_all(engine)
    with engine.begin() as conn:
        conn.execute(operator_grants.insert().values(
            grant_id="grant-1", issuer=ISSUER, subject=SUBJECT,
            permission="risk.kill_switch.activate", account_id="demo-1",
            environment="DEMO", active=active, created_at=datetime.now(timezone.utc),
            revoked_at=None,
        ))
    return FirebaseSafetyAuthorizer(
        PROJECT, verifier or FakeVerifier(), SQLAlchemyOperatorGrantRepository(engine)
    )


def test_firebase_token_and_server_side_grant_authorize_exact_scope():
    result = make_authorizer().authorize(
        "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
    )
    assert result.subject == SUBJECT
    assert result.issuer == ISSUER
    assert result.session_id.startswith(f"firebase:{SUBJECT}:")


def test_inactive_or_revoked_grant_denies():
    authorizer = make_authorizer(active=False)
    with pytest.raises(SafetyAuthorizationError, match="OPERATOR_ACCOUNT_PERMISSION_DENIED"):
        authorizer.authorize(
            "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
        )


def test_wrong_account_or_environment_denies():
    authorizer = make_authorizer()
    with pytest.raises(SafetyAuthorizationError):
        authorizer.authorize(
            "signed-firebase-token", "risk.kill_switch.activate", "live-1", "LIVE"
        )


def test_wrong_issuer_denies_even_if_verifier_returns_claims():
    claims = dict(FakeVerifier().claims)
    claims["iss"] = "https://attacker.invalid"
    authorizer = make_authorizer(verifier=FakeVerifier(claims=claims))
    with pytest.raises(SafetyAuthorizationError, match="FIREBASE_IDENTITY_CLAIMS_INVALID"):
        authorizer.authorize(
            "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
        )


def test_revoked_token_or_verifier_failure_denies():
    authorizer = make_authorizer(verifier=FakeVerifier(
        error=SafetyAuthorizationError("FIREBASE_TOKEN_INVALID_OR_REVOKED")
    ))
    with pytest.raises(SafetyAuthorizationError, match="FIREBASE_TOKEN_INVALID_OR_REVOKED"):
        authorizer.authorize(
            "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
        )


def test_grant_store_failure_fails_closed():
    class BrokenGrants:
        def is_authorized(self, **kwargs):
            raise RuntimeError("database unavailable")

    authorizer = FirebaseSafetyAuthorizer(PROJECT, FakeVerifier(), BrokenGrants())
    with pytest.raises(SafetyAuthorizationError, match="AIRBASE_GRANT_STORE_UNAVAILABLE"):
        authorizer.authorize(
            "signed-firebase-token", "risk.kill_switch.activate", "demo-1", "DEMO"
        )


def test_empty_token_or_scope_denies():
    authorizer = make_authorizer()
    with pytest.raises(SafetyAuthorizationError):
        authorizer.authorize("", "risk.kill_switch.activate", "demo-1", "DEMO")
    with pytest.raises(SafetyAuthorizationError):
        authorizer.authorize("token", "risk.kill_switch.activate", "", "DEMO")


def test_firebase_admin_verifier_enables_revocation_check(monkeypatch):
    import sys
    import time
    from types import ModuleType, SimpleNamespace
    from airbase.firebase_authorizer import FirebaseAdminTokenVerifier

    now = int(time.time())
    claims = {
        "iss": ISSUER,
        "aud": "airbase-dev",
        "sub": SUBJECT,
        "uid": SUBJECT,
        "auth_time": now - 60,
        "iat": now - 60,
        "exp": now + 300,
    }
    observed = {}

    class FakeAuth:
        @staticmethod
        def verify_id_token(token, app=None, check_revoked=False, clock_skew_seconds=0):
            observed.update(token=token, app=app, check_revoked=check_revoked,
                            clock_skew_seconds=clock_skew_seconds)
            return claims

    fake_module = ModuleType("firebase_admin")
    fake_module.auth = FakeAuth
    monkeypatch.setitem(sys.modules, "firebase_admin", fake_module)
    app = object()
    verifier = FirebaseAdminTokenVerifier(PROJECT, app=app)

    assert verifier.verify("firebase-token")["sub"] == SUBJECT
    assert observed == {
        "token": "firebase-token",
        "app": app,
        "check_revoked": True,
        "clock_skew_seconds": 30,
    }


def test_firebase_admin_verifier_rejects_wrong_project(monkeypatch):
    import sys
    import time
    from types import ModuleType
    from airbase.firebase_authorizer import FirebaseAdminTokenVerifier

    now = int(time.time())
    claims = {
        "iss": "https://securetoken.google.com/another-project",
        "aud": "another-project",
        "sub": SUBJECT,
        "uid": SUBJECT,
        "auth_time": now - 60,
        "iat": now - 60,
        "exp": now + 300,
    }

    class FakeAuth:
        @staticmethod
        def verify_id_token(token, app=None, check_revoked=False, clock_skew_seconds=0):
            return claims

    fake_module = ModuleType("firebase_admin")
    fake_module.auth = FakeAuth
    monkeypatch.setitem(sys.modules, "firebase_admin", fake_module)
    verifier = FirebaseAdminTokenVerifier(PROJECT)

    with pytest.raises(SafetyAuthorizationError, match="FIREBASE_REQUIRED_CLAIMS_INVALID"):
        verifier.verify("firebase-token")

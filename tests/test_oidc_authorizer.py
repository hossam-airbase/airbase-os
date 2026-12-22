from datetime import datetime, timedelta, timezone

import jwt
import pytest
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


@pytest.fixture
def identity():
    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = private.public_key()
    config = OIDCVerifierConfig(
        issuer="https://identity.example.test/",
        audience="airbase-api",
        jwks_url="https://identity.example.test/.well-known/jwks.json",
    )

    def issue(**overrides):
        now = datetime.now(timezone.utc)
        claims = {
            "iss": config.issuer, "aud": config.audience,
            "sub": "operator-42", "jti": "token-1", "sid": "session-9",
            "iat": now, "exp": now + timedelta(minutes=5),
            "permissions": ["risk.kill_switch.activate"],
            "airbase_accounts": [{"account_id": "demo-1", "environment": "DEMO"}],
        }
        claims.update(overrides)
        return jwt.encode(claims, private, algorithm="RS256")

    return config, public, issue


def make_authorizer(identity, revocations=None):
    config, public, _ = identity
    return OIDCJWTAuthorizer(
        config, revocations or Revocations(),
        signing_key_resolver=lambda _token: public,
    )


def test_valid_oidc_token_authorizes_exact_account_and_permission(identity):
    _, _, issue = identity
    authorizer = make_authorizer(identity)
    actor = authorizer.authorize(
        issue(), "risk.kill_switch.activate", "demo-1", "DEMO"
    )
    assert actor.subject == "operator-42"
    assert actor.session_id == "session-9"


@pytest.mark.parametrize("account,environment,permission", [
    ("other", "DEMO", "risk.kill_switch.activate"),
    ("demo-1", "LIVE", "risk.kill_switch.activate"),
    ("demo-1", "DEMO", "risk.kill_switch.deactivate"),
])
def test_scope_or_permission_mismatch_is_denied(identity, account, environment, permission):
    _, _, issue = identity
    with pytest.raises(SafetyAuthorizationError):
        make_authorizer(identity).authorize(issue(), permission, account, environment)


def test_revoked_token_is_denied(identity):
    _, _, issue = identity
    with pytest.raises(SafetyAuthorizationError, match="REVOKED"):
        make_authorizer(identity, Revocations(revoked=True)).authorize(
            issue(), "risk.kill_switch.activate", "demo-1", "DEMO"
        )


def test_revocation_store_outage_fails_closed(identity):
    _, _, issue = identity
    with pytest.raises(SafetyAuthorizationError, match="UNAVAILABLE"):
        make_authorizer(identity, Revocations(unavailable=True)).authorize(
            issue(), "risk.kill_switch.activate", "demo-1", "DEMO"
        )


def test_expired_token_is_denied(identity):
    _, _, issue = identity
    old = datetime.now(timezone.utc) - timedelta(minutes=10)
    token = issue(iat=old - timedelta(minutes=5), exp=old)
    with pytest.raises(SafetyAuthorizationError, match="INVALID"):
        make_authorizer(identity).authorize(
            token, "risk.kill_switch.activate", "demo-1", "DEMO"
        )

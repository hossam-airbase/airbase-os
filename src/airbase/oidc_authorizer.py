"""Production OIDC JWT authorization adapter for safety-sensitive operations.

The verifier accepts only signed access tokens from a configured issuer and
audience. Account-scoped permissions and live revocation checks are mandatory.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Protocol

import jwt
from jwt import PyJWKClient, PyJWTError

from airbase.safety_audit import (
    AuthenticatedOperator,
    SafetyAuthorizationError,
    SafetyAuthorizer,
)


class RevocationChecker(Protocol):
    def is_revoked(self, issuer: str, token_id: str, session_id: str) -> bool:
        """Return True when the token or its parent session has been revoked."""


@dataclass(frozen=True)
class OIDCVerifierConfig:
    issuer: str
    audience: str
    jwks_url: str
    algorithms: tuple[str, ...] = ("RS256", "ES256")
    leeway_seconds: int = 30
    permissions_claim: str = "permissions"
    account_grants_claim: str = "airbase_accounts"

    def __post_init__(self) -> None:
        if not all((self.issuer, self.audience, self.jwks_url)):
            raise ValueError("OIDC issuer, audience and JWKS URL are required.")
        if not self.algorithms or any(a not in ("RS256", "ES256") for a in self.algorithms):
            raise ValueError("Only explicitly configured RS256/ES256 algorithms are allowed.")
        if self.leeway_seconds < 0 or self.leeway_seconds > 120:
            raise ValueError("OIDC clock leeway must be between 0 and 120 seconds.")


class OIDCJWTAuthorizer(SafetyAuthorizer):
    """Validate OIDC JWTs and authorize an exact account/environment permission."""

    def __init__(
        self,
        config: OIDCVerifierConfig,
        revocations: RevocationChecker,
        *,
        signing_key_resolver: Callable[[str], object] | None = None,
    ) -> None:
        if revocations is None:
            raise ValueError("A live token/session revocation checker is mandatory.")
        self.config = config
        self.revocations = revocations
        self._jwks = PyJWKClient(config.jwks_url) if signing_key_resolver is None else None
        self._signing_key_resolver = signing_key_resolver

    def _resolve_key(self, token: str):
        if self._signing_key_resolver is not None:
            return self._signing_key_resolver(token)
        return self._jwks.get_signing_key_from_jwt(token).key

    def authorize(self, credential, permission: str, account_id: str,
                  environment: str) -> AuthenticatedOperator:
        if not isinstance(credential, str) or not credential.strip():
            raise SafetyAuthorizationError("OIDC_ACCESS_TOKEN_REQUIRED")
        if not all((permission, account_id, environment)):
            raise SafetyAuthorizationError("SAFETY_AUTHORIZATION_SCOPE_REQUIRED")
        try:
            claims = jwt.decode(
                credential,
                self._resolve_key(credential),
                algorithms=list(self.config.algorithms),
                issuer=self.config.issuer,
                audience=self.config.audience,
                leeway=self.config.leeway_seconds,
                options={
                    "require": ["exp", "iat", "iss", "aud", "sub", "jti", "sid"],
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_iat": True,
                    "verify_nbf": True,
                },
            )
        except (PyJWTError, ValueError, TypeError) as exc:
            raise SafetyAuthorizationError("OIDC_ACCESS_TOKEN_INVALID") from exc

        subject, issuer = claims.get("sub"), claims.get("iss")
        token_id, session_id = claims.get("jti"), claims.get("sid")
        if not all(isinstance(v, str) and v for v in
                   (subject, issuer, token_id, session_id)):
            raise SafetyAuthorizationError("OIDC_REQUIRED_IDENTITY_CLAIM_MISSING")

        try:
            if self.revocations.is_revoked(issuer, token_id, session_id):
                raise SafetyAuthorizationError("OIDC_TOKEN_OR_SESSION_REVOKED")
        except SafetyAuthorizationError:
            raise
        except Exception as exc:
            raise SafetyAuthorizationError("OIDC_REVOCATION_CHECK_UNAVAILABLE") from exc

        permissions = claims.get(self.config.permissions_claim)
        if not isinstance(permissions, list) or permission not in permissions:
            raise SafetyAuthorizationError("OPERATOR_PERMISSION_DENIED")

        grants = claims.get(self.config.account_grants_claim)
        allowed = isinstance(grants, list) and any(
            isinstance(grant, dict)
            and grant.get("account_id") == account_id
            and grant.get("environment") == environment
            for grant in grants
        )
        if not allowed:
            raise SafetyAuthorizationError("OPERATOR_ACCOUNT_SCOPE_DENIED")

        return AuthenticatedOperator(
            subject=subject[:256], issuer=issuer[:256], session_id=session_id[:256]
        )

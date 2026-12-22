"""Firebase Authentication adapter for Airbase's provider-neutral safety boundary.

Firebase verifies the bearer token and revocation state. Airbase resolves all
operator permissions and broker-account grants from its own database; token
custom claims never grant trading or safety authority.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Mapping, Protocol

from sqlalchemy import (
    Boolean, Column, DateTime, MetaData, String, Table, and_, select,
)

from airbase.safety_audit import (
    AuthenticatedOperator,
    SafetyAuthorizationError,
    SafetyAuthorizer,
)

firebase_identity_metadata = MetaData()
operator_grants = Table(
    "identity_operator_grants",
    firebase_identity_metadata,
    Column("grant_id", String(36), primary_key=True),
    Column("issuer", String(256), nullable=False),
    Column("subject", String(256), nullable=False),
    Column("permission", String(128), nullable=False),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("active", Boolean, nullable=False, default=True),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("revoked_at", DateTime(timezone=True), nullable=True),
)


class FirebaseTokenVerifier(Protocol):
    def verify(self, token: str) -> Mapping[str, object]:
        """Verify signature, project, expiry and revocation; raise on any failure."""


class OperatorGrantRepository(Protocol):
    def is_authorized(
        self, *, issuer: str, subject: str, permission: str,
        account_id: str, environment: str,
    ) -> bool:
        """Resolve a current server-side grant. Store failures must raise."""


@dataclass(frozen=True)
class FirebaseProjectConfig:
    project_id: str

    def __post_init__(self) -> None:
        if not self.project_id or "/" in self.project_id:
            raise ValueError("A valid Firebase project ID is required.")

    @property
    def issuer(self) -> str:
        return f"https://securetoken.google.com/{self.project_id}"


class FirebaseVerificationUnavailable(RuntimeError):
    """Firebase infrastructure could not complete token verification."""


class FirebaseAdminTokenVerifier:
    """Thin, lazy adapter around firebase-admin; no SDK import in core tests."""

    def __init__(self, project: FirebaseProjectConfig, app=None) -> None:
        self.project = project
        self.app = app

    def verify(self, token: str) -> Mapping[str, object]:
        try:
            from firebase_admin import auth
            claims = auth.verify_id_token(
                token, app=self.app, check_revoked=True, clock_skew_seconds=30
            )
        except Exception as exc:
            # Distinguish infrastructure failure from a token the caller must re-authenticate.
            unavailable_types = {
                "CertificateFetchError", "UnavailableError",
                "DeadlineExceededError", "InternalError", "ResourceExhaustedError",
            }
            if isinstance(exc, (ConnectionError, TimeoutError, OSError)) or type(exc).__name__ in unavailable_types:
                raise FirebaseVerificationUnavailable("FIREBASE_VERIFICATION_UNAVAILABLE") from exc
            raise SafetyAuthorizationError("FIREBASE_TOKEN_INVALID_OR_REVOKED") from exc

        issuer = claims.get("iss")
        audience = claims.get("aud")
        subject = claims.get("sub")
        uid = claims.get("uid")
        auth_time = claims.get("auth_time")
        issued_at = claims.get("iat")
        expires_at = claims.get("exp")
        if (
            issuer != self.project.issuer
            or audience != self.project.project_id
            or not isinstance(subject, str) or not subject
            or subject != uid
            or not isinstance(auth_time, (int, float))
            or not isinstance(issued_at, (int, float))
            or not isinstance(expires_at, (int, float))
        ):
            raise SafetyAuthorizationError("FIREBASE_REQUIRED_CLAIMS_INVALID")
        now = datetime.now(timezone.utc).timestamp()
        if auth_time > now + 30 or issued_at > now + 30 or expires_at <= now:
            raise SafetyAuthorizationError("FIREBASE_TOKEN_TIME_CLAIMS_INVALID")
        return claims


class SQLAlchemyOperatorGrantRepository:
    """Reads grants from Airbase's DB; never trusts client or Firebase custom claims."""

    def __init__(self, engine) -> None:
        self.engine = engine

    def is_authorized(
        self, *, issuer: str, subject: str, permission: str,
        account_id: str, environment: str,
    ) -> bool:
        statement = select(operator_grants.c.grant_id).where(and_(
            operator_grants.c.issuer == issuer,
            operator_grants.c.subject == subject,
            operator_grants.c.permission == permission,
            operator_grants.c.account_id == account_id,
            operator_grants.c.environment == environment,
            operator_grants.c.active.is_(True),
            operator_grants.c.revoked_at.is_(None),
        )).limit(1)
        with self.engine.connect() as connection:
            return connection.execute(statement).first() is not None


class FirebaseSafetyAuthorizer(SafetyAuthorizer):
    """Firebase token authentication + Airbase-owned account-scoped authorization."""

    def __init__(
        self,
        project: FirebaseProjectConfig,
        token_verifier: FirebaseTokenVerifier,
        grants: OperatorGrantRepository,
    ) -> None:
        if token_verifier is None or grants is None:
            raise ValueError("Firebase verifier and Airbase grant repository are mandatory.")
        self.project = project
        self.token_verifier = token_verifier
        self.grants = grants

    def authorize(
        self, credential, permission: str, account_id: str, environment: str,
    ) -> AuthenticatedOperator:
        if not isinstance(credential, str) or not credential.strip():
            raise SafetyAuthorizationError("FIREBASE_BEARER_TOKEN_REQUIRED")
        if not all((permission, account_id, environment)):
            raise SafetyAuthorizationError("SAFETY_AUTHORIZATION_SCOPE_REQUIRED")
        try:
            claims = self.token_verifier.verify(credential)
        except (SafetyAuthorizationError, FirebaseVerificationUnavailable):
            raise
        except Exception as exc:
            raise FirebaseVerificationUnavailable("FIREBASE_TOKEN_VERIFICATION_UNAVAILABLE") from exc

        subject = claims.get("sub")
        issuer = claims.get("iss")
        auth_time = claims.get("auth_time")
        if (
            issuer != self.project.issuer
            or not isinstance(subject, str) or not subject
            or not isinstance(auth_time, (int, float))
        ):
            raise SafetyAuthorizationError("FIREBASE_IDENTITY_CLAIMS_INVALID")

        try:
            allowed = self.grants.is_authorized(
                issuer=issuer, subject=subject, permission=permission,
                account_id=account_id, environment=environment,
            )
        except Exception as exc:
            raise SafetyAuthorizationError("AIRBASE_GRANT_STORE_UNAVAILABLE") from exc
        if not allowed:
            raise SafetyAuthorizationError("OPERATOR_ACCOUNT_PERMISSION_DENIED")

        # Firebase ID tokens do not expose a standard OIDC sid. auth_time is
        # the verified authentication epoch; Firebase Admin check_revoked=True
        # validates the token against the user's revocation timestamp.
        session_id = f"firebase:{subject}:{int(auth_time)}"
        return AuthenticatedOperator(
            subject=subject[:256], issuer=issuer[:256], session_id=session_id[:256]
        )

"""Audited, account-scoped operator grant administration."""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import hmac
import json
from uuid import uuid4

from sqlalchemy import Column, DateTime, Integer, MetaData, String, Table, insert, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from airbase.firebase_authorizer import FirebaseProjectConfig, FirebaseTokenVerifier, operator_grants
from airbase.safety import account_locks
from airbase.safety_audit import (
    AuthenticatedOperator, SafetyAuthorizationError, SafetyAuthorizer,
    audit_events, _canonical_datetime,
)


class AuditedOperatorGrantController:
    """Mutates grants and appends immutable audit records in one DB transaction.

    Administrators must already hold identity.grant.create/revoke for the exact
    target broker account and environment. A Firebase login is insufficient.
    """

    def __init__(self, engine, authorizer: SafetyAuthorizer) -> None:
        if engine is None or authorizer is None:
            raise ValueError("Database and trusted authorizer are mandatory.")
        self.engine = engine
        self.authorizer = authorizer

    def create_grant(
        self, *, issuer: str, subject: str, permission: str,
        account_id: str, environment: str, credential,
        reason: str,
    ) -> str:
        self._validate_target(issuer, subject, permission, account_id, environment, reason)
        actor = self.authorizer.authorize(
            credential, "identity.grant.create", account_id, environment
        )
        self._validate_actor(actor)
        grant_id = str(uuid4())
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            self._lock_scope(conn, account_id, environment, now)
            self._assert_current_admin_grant(
                conn, actor, "identity.grant.create", account_id, environment
            )
            existing = conn.execute(select(operator_grants.c.grant_id).where(
                operator_grants.c.issuer == issuer,
                operator_grants.c.subject == subject,
                operator_grants.c.permission == permission,
                operator_grants.c.account_id == account_id,
                operator_grants.c.environment == environment,
                operator_grants.c.active.is_(True),
                operator_grants.c.revoked_at.is_(None),
            ).limit(1)).first()
            if existing:
                raise ValueError("ACTIVE_OPERATOR_GRANT_ALREADY_EXISTS")
            conn.execute(insert(operator_grants).values(
                grant_id=grant_id, issuer=issuer, subject=subject,
                permission=permission, account_id=account_id,
                environment=environment, active=True, created_at=now, revoked_at=None,
            ))
            self._append_audit(
                conn, actor, account_id, environment, "identity.grant.create",
                True, reason, now,
            )
        return grant_id

    def revoke_grant(
        self, *, grant_id: str, account_id: str, environment: str,
        credential, reason: str,
    ) -> str:
        if not all((grant_id, account_id, environment, reason, credential)):
            raise ValueError("Grant ID, scope, reason and credential are required.")
        actor = self.authorizer.authorize(
            credential, "identity.grant.revoke", account_id, environment
        )
        self._validate_actor(actor)
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            self._lock_scope(conn, account_id, environment, now)
            self._assert_current_admin_grant(
                conn, actor, "identity.grant.revoke", account_id, environment
            )
            grant = conn.execute(select(operator_grants).where(
                operator_grants.c.grant_id == grant_id,
                operator_grants.c.account_id == account_id,
                operator_grants.c.environment == environment,
                operator_grants.c.active.is_(True),
                operator_grants.c.revoked_at.is_(None),
            )).mappings().first()
            if grant is None:
                raise ValueError("ACTIVE_OPERATOR_GRANT_NOT_FOUND_IN_SCOPE")
            conn.execute(update(operator_grants).where(
                operator_grants.c.grant_id == grant_id,
                operator_grants.c.active.is_(True),
            ).values(active=False, revoked_at=now))
            self._append_audit(
                conn, actor, account_id, environment, "identity.grant.revoke",
                False, reason, now,
            )
        return grant_id

    @staticmethod
    def _assert_current_admin_grant(conn, actor, permission, account_id, environment):
        # Recheck under the same account lock as the mutation. This closes the
        # revoke-vs-admin-action race left by a pre-transaction token check.
        current = conn.execute(select(operator_grants.c.grant_id).where(
            operator_grants.c.issuer == actor.issuer,
            operator_grants.c.subject == actor.subject,
            operator_grants.c.permission == permission,
            operator_grants.c.account_id == account_id,
            operator_grants.c.environment == environment,
            operator_grants.c.active.is_(True),
            operator_grants.c.revoked_at.is_(None),
        ).limit(1)).first()
        if current is None:
            raise SafetyAuthorizationError("OPERATOR_ADMIN_GRANT_REVOKED_OR_MISSING")

    @staticmethod
    def _validate_target(issuer, subject, permission, account_id, environment, reason):
        if not all((issuer, subject, permission, account_id, environment, reason)):
            raise ValueError("Grant identity, permission, scope and reason are required.")
        if len(issuer) > 256 or len(subject) > 256 or len(permission) > 128:
            raise ValueError("Grant field exceeds its storage limit.")
        if len(account_id) > 128 or len(environment) > 16 or len(reason) > 1000:
            raise ValueError("Grant scope or reason exceeds its storage limit.")
        if environment not in {"DEMO", "LIVE"}:
            raise ValueError("Environment must be DEMO or LIVE.")

    @staticmethod
    def _validate_actor(actor):
        if not isinstance(actor, AuthenticatedOperator) or not all(
            (actor.subject, actor.issuer, actor.session_id)
        ):
            raise SafetyAuthorizationError("AUTHENTICATED_OPERATOR_CLAIMS_INVALID")

    @staticmethod
    def _lock_scope(conn, account_id, environment, now):
        values = dict(account_id=account_id, environment=environment, created_at=now)
        dialect = conn.engine.dialect.name
        if dialect == "postgresql":
            conn.execute(pg_insert(account_locks).values(**values).on_conflict_do_nothing())
        elif dialect == "sqlite":
            conn.execute(sqlite_insert(account_locks).values(**values).on_conflict_do_nothing())
        else:
            raise RuntimeError("Unsupported identity grant database dialect.")
        statement = select(account_locks.c.account_id).where(
            account_locks.c.account_id == account_id,
            account_locks.c.environment == environment,
        )
        if dialect == "postgresql":
            statement = statement.with_for_update()
        conn.execute(statement).one()

    @staticmethod
    def _append_audit(conn, actor, account_id, environment, action, active, reason, now):
        prior = conn.execute(select(audit_events).where(
            audit_events.c.account_id == account_id,
            audit_events.c.environment == environment,
        ).order_by(audit_events.c.sequence_no.desc()).limit(1)).mappings().first()
        sequence = int(prior["sequence_no"]) + 1 if prior else 1
        previous_hash = prior["event_hash"] if prior else "0" * 64
        event = dict(
            event_id=str(uuid4()), sequence_no=sequence, account_id=account_id,
            environment=environment, action=action, active="true" if active else "false",
            reason=reason[:1000], actor_subject=actor.subject[:256],
            actor_issuer=actor.issuer[:256], session_id=actor.session_id[:256],
            occurred_at=now, previous_hash=previous_hash,
        )
        canonical = json.dumps(
            {key: (_canonical_datetime(value) if isinstance(value, datetime) else value)
             for key, value in event.items()},
            sort_keys=True, separators=(",", ":"),
        )
        digest = hashlib.sha256((previous_hash + canonical).encode()).hexdigest()
        conn.execute(insert(audit_events).values(**event, event_hash=digest))
        return digest


identity_bootstrap_metadata = MetaData()
identity_bootstrap_state = Table(
    "identity_bootstrap_state", identity_bootstrap_metadata,
    Column("singleton_id", Integer, primary_key=True),
    Column("issuer", String(256), nullable=False),
    Column("subject", String(256), nullable=False),
    Column("consumed_at", DateTime(timezone=True), nullable=False),
)


class FirstAdminBootstrap:
    """Deployment-only one-time first-owner bootstrap; never mount as an API route."""

    INITIAL_PERMISSIONS = (
        "identity.grant.create",
        "identity.grant.revoke",
        "risk.kill_switch.activate",
        "risk.kill_switch.deactivate",
    )

    def __init__(
        self, engine, project: FirebaseProjectConfig,
        token_verifier: FirebaseTokenVerifier, one_time_secret: str,
    ) -> None:
        if not all((engine, project, token_verifier, one_time_secret)):
            raise ValueError("Bootstrap dependencies and one-time secret are mandatory.")
        if len(one_time_secret) < 32:
            raise ValueError("Bootstrap secret must contain at least 32 characters.")
        self.engine = engine
        self.project = project
        self.token_verifier = token_verifier
        self.one_time_secret = one_time_secret
        identity_bootstrap_metadata.create_all(engine)
        if engine.dialect.name == "sqlite":
            with engine.begin() as conn:
                conn.exec_driver_sql("""
                    CREATE TRIGGER IF NOT EXISTS trg_identity_bootstrap_no_update
                    BEFORE UPDATE ON identity_bootstrap_state
                    BEGIN SELECT RAISE(ABORT, 'identity bootstrap state is immutable'); END
                """)
                conn.exec_driver_sql("""
                    CREATE TRIGGER IF NOT EXISTS trg_identity_bootstrap_no_delete
                    BEFORE DELETE ON identity_bootstrap_state
                    BEGIN SELECT RAISE(ABORT, 'identity bootstrap state is immutable'); END
                """)

    def bootstrap_first_admin(
        self, *, firebase_id_token: str, supplied_secret: str,
        account_id: str, environment: str, reason: str,
    ) -> tuple[str, ...]:
        if not all((firebase_id_token, supplied_secret, account_id, environment, reason)):
            raise ValueError("Token, bootstrap secret, account scope and reason are required.")
        if environment not in {"DEMO", "LIVE"}:
            raise ValueError("Environment must be DEMO or LIVE.")
        if not hmac.compare_digest(supplied_secret, self.one_time_secret):
            raise SafetyAuthorizationError("FIRST_ADMIN_BOOTSTRAP_SECRET_INVALID")

        try:
            claims = self.token_verifier.verify(firebase_id_token)
        except Exception as exc:
            raise SafetyAuthorizationError("FIRST_ADMIN_FIREBASE_IDENTITY_INVALID") from exc
        issuer, audience, subject, uid, auth_time = (
            claims.get("iss"), claims.get("aud"), claims.get("sub"),
            claims.get("uid"), claims.get("auth_time")
        )
        if (
            issuer != self.project.issuer
            or audience != self.project.project_id
            or not isinstance(subject, str) or not subject
            or uid != subject
            or not isinstance(auth_time, (int, float))
        ):
            raise SafetyAuthorizationError("FIRST_ADMIN_FIREBASE_CLAIMS_INVALID")

        now = datetime.now(timezone.utc)
        actor = AuthenticatedOperator(
            subject=subject[:256], issuer=issuer[:256],
            session_id=f"firebase:{subject}:{int(auth_time)}"[:256],
        )
        created_ids = []
        try:
            with self.engine.begin() as conn:
                # Singleton PK serializes competing bootstrap attempts. The marker
                # and grants commit atomically; a rollback leaves bootstrap unused.
                conn.execute(insert(identity_bootstrap_state).values(
                    singleton_id=1, issuer=issuer[:256],
                    subject=subject[:256], consumed_at=now,
                ))
                active_count = conn.execute(select(operator_grants.c.grant_id).where(
                    operator_grants.c.active.is_(True),
                    operator_grants.c.revoked_at.is_(None),
                ).limit(1)).first()
                if active_count:
                    raise ValueError("FIRST_ADMIN_BOOTSTRAP_NOT_ALLOWED_GRANTS_ALREADY_EXIST")

                AuditedOperatorGrantController._lock_scope(
                    conn, account_id, environment, now
                )
                for permission in self.INITIAL_PERMISSIONS:
                    grant_id = str(uuid4())
                    conn.execute(insert(operator_grants).values(
                        grant_id=grant_id, issuer=issuer, subject=subject,
                        permission=permission, account_id=account_id,
                        environment=environment, active=True,
                        created_at=now, revoked_at=None,
                    ))
                    AuditedOperatorGrantController._append_audit(
                        conn, actor, account_id, environment,
                        "identity.bootstrap.first_admin", True,
                        f"{reason}: granted {permission}", now,
                    )
                    created_ids.append(grant_id)
        except Exception:
            # Unique singleton conflict is intentionally reported as already used.
            with self.engine.connect() as conn:
                consumed = conn.execute(select(identity_bootstrap_state.c.singleton_id)
                    .where(identity_bootstrap_state.c.singleton_id == 1)).first()
            if consumed:
                raise ValueError("FIRST_ADMIN_BOOTSTRAP_ALREADY_CONSUMED")
            raise
        return tuple(created_ids)

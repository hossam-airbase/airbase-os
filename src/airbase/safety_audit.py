"""Authenticated, append-only, hash-chained safety audit.

The identity provider adapter is the trust boundary. Never construct an
AuthenticatedOperator from client-supplied identity fields.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
from uuid import uuid4

from sqlalchemy import (
    BigInteger, Column, DateTime, MetaData, String, Table, UniqueConstraint, Uuid,
    insert, select,
)
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from airbase.safety import account_locks, kill_switches, metadata as safety_metadata


@dataclass(frozen=True)
class AuthenticatedOperator:
    subject: str
    issuer: str
    session_id: str


class SafetyAuthorizationError(PermissionError):
    pass


class SafetyAuthorizer:
    """Implement with the platform's validated identity/session middleware."""

    def authorize(self, credential, permission: str, account_id: str,
                  environment: str) -> AuthenticatedOperator:
        raise NotImplementedError


audit_metadata = MetaData()
audit_events = Table(
    "risk_safety_audit_events", audit_metadata,
    Column("event_id", Uuid(as_uuid=False), primary_key=True),
    Column("sequence_no", BigInteger, nullable=False),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("action", String(64), nullable=False),
    Column("active", String(5), nullable=False),
    Column("reason", String(1000), nullable=False),
    Column("actor_subject", String(256), nullable=False),
    Column("actor_issuer", String(256), nullable=False),
    Column("session_id", String(256), nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    Column("previous_hash", String(64), nullable=False),
    Column("event_hash", String(64), nullable=False, unique=True),
    UniqueConstraint("account_id", "environment", "sequence_no",
                     name="uq_safety_audit_scope_sequence"),
)


def _canonical_datetime(value: datetime) -> str:
    normalized = (value.replace(tzinfo=timezone.utc) if value.tzinfo is None
                  else value.astimezone(timezone.utc))
    return normalized.isoformat()


class AuditedSafetyController:
    def __init__(self, engine, authorizer: SafetyAuthorizer):
        if authorizer is None:
            raise ValueError("A trusted SafetyAuthorizer is mandatory.")
        self.engine = engine
        self.authorizer = authorizer
        safety_metadata.create_all(engine)
        audit_metadata.create_all(engine)
        if engine.dialect.name == "sqlite":
            with engine.begin() as conn:
                conn.exec_driver_sql("""
                    CREATE TRIGGER IF NOT EXISTS trg_safety_audit_no_update
                    BEFORE UPDATE ON risk_safety_audit_events
                    BEGIN SELECT RAISE(ABORT, 'safety audit is append-only'); END
                """)
                conn.exec_driver_sql("""
                    CREATE TRIGGER IF NOT EXISTS trg_safety_audit_no_delete
                    BEFORE DELETE ON risk_safety_audit_events
                    BEGIN SELECT RAISE(ABORT, 'safety audit is append-only'); END
                """)

    def set_kill_switch(self, account_id: str, environment: str, active: bool,
                        reason: str, credential) -> str:
        if not account_id or not environment or not reason or credential is None:
            raise ValueError("Scope, reason and authenticated credential are required.")
        permission = "risk.kill_switch.activate" if active else "risk.kill_switch.deactivate"
        actor = self.authorizer.authorize(credential, permission, account_id, environment)
        if not isinstance(actor, AuthenticatedOperator) or not all(
            (actor.subject, actor.issuer, actor.session_id)
        ):
            raise SafetyAuthorizationError("AUTHENTICATED_OPERATOR_CLAIMS_INVALID")

        now = datetime.now(timezone.utc)
        values = dict(active="true" if active else "false", reason=reason[:1000],
                      updated_at=now, updated_by=actor.subject[:128])
        dialect = self.engine.dialect.name
        with self.engine.begin() as conn:
            lock_values = dict(account_id=account_id, environment=environment,
                               created_at=now)
            if dialect == "postgresql":
                conn.execute(pg_insert(account_locks).values(**lock_values)
                             .on_conflict_do_nothing())
            elif dialect == "sqlite":
                conn.execute(sqlite_insert(account_locks).values(**lock_values)
                             .on_conflict_do_nothing())
            lock_stmt = select(account_locks.c.account_id).where(
                account_locks.c.account_id == account_id,
                account_locks.c.environment == environment)
            if dialect == "postgresql":
                lock_stmt = lock_stmt.with_for_update()
            conn.execute(lock_stmt).one()

            if dialect == "postgresql":
                conn.execute(pg_insert(kill_switches).values(
                    account_id=account_id, environment=environment, **values
                ).on_conflict_do_update(
                    index_elements=[kill_switches.c.account_id,
                                    kill_switches.c.environment], set_=values))
            elif dialect == "sqlite":
                conn.execute(sqlite_insert(kill_switches).values(
                    account_id=account_id, environment=environment, **values
                ).on_conflict_do_update(
                    index_elements=[kill_switches.c.account_id,
                                    kill_switches.c.environment], set_=values))
            else:
                raise RuntimeError("Unsupported safety database dialect.")

            prior = conn.execute(select(audit_events).where(
                audit_events.c.account_id == account_id,
                audit_events.c.environment == environment
            ).order_by(audit_events.c.sequence_no.desc()).limit(1)).mappings().first()
            sequence = int(prior["sequence_no"]) + 1 if prior else 1
            previous_hash = prior["event_hash"] if prior else "0" * 64
            event = dict(
                event_id=str(uuid4()), sequence_no=sequence, account_id=account_id,
                environment=environment, action=permission,
                active="true" if active else "false", reason=reason[:1000],
                actor_subject=actor.subject[:256], actor_issuer=actor.issuer[:256],
                session_id=actor.session_id[:256], occurred_at=now,
                previous_hash=previous_hash,
            )
            canonical = json.dumps(
                {k: (_canonical_datetime(v) if isinstance(v, datetime) else v)
                 for k, v in event.items()},
                sort_keys=True, separators=(",", ":"))
            digest = hashlib.sha256((previous_hash + canonical).encode()).hexdigest()
            conn.execute(insert(audit_events).values(**event, event_hash=digest))
        return digest

    def verify_chain(self, account_id: str, environment: str) -> bool:
        with self.engine.connect() as conn:
            rows = conn.execute(select(audit_events).where(
                audit_events.c.account_id == account_id,
                audit_events.c.environment == environment
            ).order_by(audit_events.c.sequence_no)).mappings().all()
        previous = "0" * 64
        for expected, row in enumerate(rows, start=1):
            if int(row["sequence_no"]) != expected or row["previous_hash"] != previous:
                return False
            event = {k: row[k] for k in (
                "event_id", "sequence_no", "account_id", "environment", "action",
                "active", "reason", "actor_subject", "actor_issuer", "session_id",
                "occurred_at", "previous_hash")}
            canonical = json.dumps(
                {k: (_canonical_datetime(v) if isinstance(v, datetime) else v)
                 for k, v in event.items()},
                sort_keys=True, separators=(",", ":"))
            digest = hashlib.sha256((previous + canonical).encode()).hexdigest()
            if digest != row["event_hash"]:
                return False
            previous = digest
        return True

"""Durable order, outbox and simulator persistence.

PostgreSQL is the production target. SQLite is used for local tests only.
Remote broker calls are always made outside database transactions.
"""
from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    JSON, DateTime, ForeignKey, Integer, MetaData, Numeric, String, Table, Column,
    UniqueConstraint, Uuid, create_engine, insert, select, update,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.pool import StaticPool

metadata = MetaData()
json_type = JSON().with_variant(JSONB(), "postgresql")

orders = Table(
    "orders", metadata,
    Column("order_id", Uuid(as_uuid=False), primary_key=True),
    Column("idempotency_key", Uuid(as_uuid=False), nullable=False),
    Column("payload_hash", String(64), nullable=False),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("direction", String(8), nullable=False),
    Column("order_kind", String(24), nullable=False, default="ENTRY"),
    Column("quantity", Numeric(28, 12), nullable=False),
    Column("status", String(32), nullable=False),
    Column("broker_order_id", String(128)),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint("account_id", "environment", "idempotency_key",
                     name="uq_orders_account_environment_idempotency"),
)

order_lifecycle_heads = Table(
    "order_lifecycle_heads", metadata,
    Column("order_id", Uuid(as_uuid=False), ForeignKey("orders.order_id"), primary_key=True),
    Column("aggregate_version", Integer, nullable=False),
    Column("status", String(40), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
)

order_lifecycle_events = Table(
    "order_lifecycle_events", metadata,
    Column("event_id", Uuid(as_uuid=False), primary_key=True),
    Column("order_id", Uuid(as_uuid=False), ForeignKey("orders.order_id"), nullable=False),
    Column("aggregate_version", Integer, nullable=False),
    Column("event_type", String(96), nullable=False),
    Column("from_status", String(40)),
    Column("to_status", String(40), nullable=False),
    Column("source", String(48), nullable=False),
    Column("actor", String(128), nullable=False),
    Column("correlation_id", String(128)),
    Column("causation_id", String(128)),
    Column("payload", json_type, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint("order_id", "aggregate_version", name="uq_order_lifecycle_order_version"),
)

def _insert_initial_order_lifecycle(conn, row: dict[str, Any], source: str = "OMS") -> None:
    """Seed lifecycle head/event in the same transaction as order and outbox."""
    now = row["created_at"]
    conn.execute(insert(order_lifecycle_heads).values(
        order_id=row["order_id"], aggregate_version=1,
        status=row["status"], updated_at=now,
    ))
    conn.execute(insert(order_lifecycle_events).values(
        event_id=str(uuid4()), order_id=row["order_id"], aggregate_version=1,
        event_type="ORDER_PERSISTED", from_status=None, to_status=row["status"],
        source=source, actor="airbase-oms", correlation_id=None, causation_id=None,
        payload={"idempotency_key": str(row["idempotency_key"]),
                 "account_id": str(row["account_id"]),
                 "environment": str(row["environment"])},
        occurred_at=now,
    ))

def _journal_order_transition(conn, engine: Engine, order_id: str, to_status: str,
                             event_type: str, source: str, *,
                             broker_order_id: str | None = None,
                             payload: dict[str, Any] | None = None) -> bool:
    """Update order projection and lifecycle journal in the caller's transaction."""
    from airbase.order_lifecycle import OrderLifecycleJournal
    head_stmt = select(order_lifecycle_heads).where(
        order_lifecycle_heads.c.order_id == order_id
    )
    if engine.dialect.name == "postgresql":
        head_stmt = head_stmt.with_for_update()
    head = conn.execute(head_stmt).mappings().first()
    if head is None:
        raise RuntimeError(f"Missing lifecycle head for order {order_id}")
    current = str(head["status"])
    if current != to_status:
        journal = object.__new__(OrderLifecycleJournal)
        journal.engine = engine
        journal._transition_in_transaction(
            conn, order_id, int(head["aggregate_version"]), to_status, event_type,
            source=source, actor="airbase-order-repository", payload=payload or {},
            correlation_id=None, causation_id=None,
        )
    if broker_order_id is not None:
        conn.execute(update(orders).where(
            orders.c.order_id == order_id
        ).values(broker_order_id=broker_order_id,
                 updated_at=datetime.now(timezone.utc)))
    elif current == to_status:
        conn.execute(update(orders).where(
            orders.c.order_id == order_id
        ).values(updated_at=datetime.now(timezone.utc)))
    return current != to_status


outbox = Table(
    "outbox_events", metadata,
    Column("event_id", Uuid(as_uuid=False), primary_key=True),
    Column("aggregate_id", Uuid(as_uuid=False), ForeignKey("orders.order_id"), nullable=False),
    Column("event_type", String(128), nullable=False),
    Column("payload", json_type, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("published_at", DateTime(timezone=True)),
    Column("attempts", Integer, nullable=False, default=0),
    Column("available_at", DateTime(timezone=True), nullable=False),
    Column("locked_until", DateTime(timezone=True)),
    Column("lock_token", Uuid(as_uuid=False)),
    Column("dead_lettered_at", DateTime(timezone=True)),
    Column("last_error", String(2000)),
)

simulated_broker_orders = Table(
    "simulated_broker_orders", metadata,
    Column("broker_order_id", String(128), primary_key=True),
    Column("client_order_id", Uuid(as_uuid=False), nullable=False, unique=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("direction", String(8), nullable=False),
    Column("quantity", Numeric(28, 12), nullable=False),
    Column("accepted", Integer, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)

def canonical_payload(intent: Any) -> dict[str, str]:
    return {
        "account_id": intent.account_id,
        "environment": intent.environment.value,
        "instrument": intent.instrument,
        "direction": intent.direction.value,
        "quantity": str(intent.quantity),
    }

def payload_digest(payload: dict[str, str]) -> str:
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()

class OrderRepository:
    """Atomic order/outbox repository plus leased outbox operations."""

    def __init__(self, url: str | None = None, engine: Engine | None = None):
        url = url or os.getenv("AIRBASE_DATABASE_URL", "sqlite+pysqlite:///:memory:")
        if engine is not None:
            self.engine = engine
        elif url in ("sqlite:///:memory:", "sqlite+pysqlite:///:memory:"):
            self.engine = create_engine(
                url, future=True, pool_pre_ping=True,
                connect_args={"check_same_thread": False}, poolclass=StaticPool,
            )
        else:
            self.engine = create_engine(url, future=True, pool_pre_ping=True,
                                       pool_size=10, max_overflow=10)
        metadata.create_all(self.engine)

    def create_or_get(self, intent: Any, status: str) -> tuple[dict[str, Any], bool]:
        payload = canonical_payload(intent)
        digest = payload_digest(payload)
        order_id = str(uuid4())
        now = datetime.now(timezone.utc)
        row = {
            "order_id": order_id, "idempotency_key": str(intent.idempotency_key),
            "payload_hash": digest, **payload, "order_kind": "ENTRY", "status": status,
            "broker_order_id": None, "created_at": now, "updated_at": now,
        }
        try:
            with self.engine.begin() as conn:
                conn.execute(insert(orders).values(**row))
                conn.execute(insert(outbox).values(
                    event_id=str(uuid4()), aggregate_id=order_id,
                    event_type="OrderSubmissionRequested",
                    payload={"order_id": order_id, "client_order_id": order_id,
                             "idempotency_key": str(intent.idempotency_key), **payload},
                    created_at=now, published_at=None, attempts=0,
                    available_at=now, locked_until=None, lock_token=None,
                ))
                _insert_initial_order_lifecycle(conn, row, source="OMS")
            return row, True
        except IntegrityError:
            existing = self.get_by_key(
                intent.account_id, intent.environment.value, str(intent.idempotency_key)
            )
            if existing is None:
                raise
            if existing["payload_hash"] != digest:
                raise IdempotencyConflict(
                    "Idempotency key was already used with a different order payload."
                )
            return existing, False

    def create_protective_exit(self, request: Any) -> tuple[dict[str, Any], bool]:
        """Persist a validated reduce-only exit and its outbox event atomically."""
        payload = {
            "order_id": str(uuid4()),
            "client_order_id": None,
            "account_id": request.account_id,
            "environment": request.environment,
            "instrument": request.instrument,
            "direction": request.direction.value,
            "quantity": str(request.quantity),
            "idempotency_key": str(request.idempotency_key),
            "reduce_only": True,
            "position_version": int(request.position_version),
            "position_quantity": str(request.position_quantity),
            "reason": request.reason,
        }
        payload["client_order_id"] = payload["order_id"]
        # Include reduce-only semantics and the source position version in the hash.
        digest_payload = {k: v for k, v in payload.items()
                          if k not in ("order_id", "client_order_id")}
        digest = hashlib.sha256(json.dumps(digest_payload, sort_keys=True,
            separators=(",", ":")).encode()).hexdigest()
        now = datetime.now(timezone.utc)
        row = {
            "order_id": payload["order_id"], "idempotency_key": payload["idempotency_key"],
            "payload_hash": digest, "account_id": payload["account_id"],
            "environment": payload["environment"], "instrument": payload["instrument"],
            "direction": payload["direction"], "order_kind": "PROTECTIVE_EXIT",
            "quantity": request.quantity,
            "status": "PROTECTIVE_EXIT_PENDING", "broker_order_id": None,
            "created_at": now, "updated_at": now,
        }
        try:
            with self.engine.begin() as conn:
                conn.execute(insert(orders).values(**row))
                conn.execute(insert(outbox).values(
                    event_id=str(uuid4()), aggregate_id=payload["order_id"],
                    event_type="ProtectiveExitRequested", payload=payload,
                    created_at=now, published_at=None, attempts=0,
                    available_at=now, locked_until=None, lock_token=None,
                ))
                _insert_initial_order_lifecycle(conn, row, source="OMS_PROTECTIVE_EXIT")
            return row, True
        except IntegrityError:
            existing = self.get_by_key(payload["account_id"], payload["environment"],
                                       payload["idempotency_key"])
            if existing is None:
                raise
            if existing["payload_hash"] != digest:
                raise IdempotencyConflict(
                    "Protective exit idempotency key reused with a different payload."
                )
            return existing, False

    def get_by_key(self, account_id: str, environment: str, key: str):
        with self.engine.connect() as conn:
            row = conn.execute(select(orders).where(
                orders.c.account_id == account_id,
                orders.c.environment == environment,
                orders.c.idempotency_key == key,
            )).mappings().first()
        return dict(row) if row else None

    def get_order(self, order_id: str):
        with self.engine.connect() as conn:
            row = conn.execute(select(orders).where(
                orders.c.order_id == order_id
            )).mappings().first()
        return dict(row) if row else None

    def update_status(self, order_id: str, status: str,
                      broker_order_id: str | None = None) -> None:
        with self.engine.begin() as conn:
            conn.execute(update(orders).where(orders.c.order_id == order_id).values(
                status=status, broker_order_id=broker_order_id,
                updated_at=datetime.now(timezone.utc),
            ))

    def unresolved_orders(self) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(orders).where(
                orders.c.status.in_(["SUBMISSION_PENDING", "SUBMISSION_UNKNOWN",
                                     "PROTECTIVE_EXIT_UNKNOWN"])
            )).mappings().all()
        return [dict(row) for row in rows]

    def claim_outbox(self, limit: int = 20, lease_seconds: int = 30) -> list[dict[str, Any]]:
        """Atomically lease due events. PostgreSQL workers skip rows leased by peers."""
        if limit <= 0 or lease_seconds <= 0:
            raise ValueError("Outbox claim limit and lease duration must be positive.")
        now = datetime.now(timezone.utc)
        token = str(uuid4())
        with self.engine.begin() as conn:
            stmt = select(outbox).where(
                outbox.c.published_at.is_(None),
                outbox.c.dead_lettered_at.is_(None),
                outbox.c.available_at <= now,
                (outbox.c.locked_until.is_(None) | (outbox.c.locked_until < now)),
            ).order_by(outbox.c.created_at).limit(limit)
            if self.engine.dialect.name == "postgresql":
                stmt = stmt.with_for_update(skip_locked=True)
            candidates = conn.execute(stmt).mappings().all()
            claimed = []
            for candidate in candidates:
                result = conn.execute(update(outbox).where(
                    outbox.c.event_id == candidate["event_id"],
                    outbox.c.published_at.is_(None),
                    outbox.c.dead_lettered_at.is_(None),
                    (outbox.c.locked_until.is_(None) | (outbox.c.locked_until < now)),
                ).values(
                    locked_until=now + timedelta(seconds=lease_seconds),
                    lock_token=token,
                    attempts=outbox.c.attempts + 1,
                ).returning(outbox))
                row = result.mappings().first()
                if row:
                    claimed.append(dict(row))
        return claimed

    def complete_outbox(self, event_id: str, lock_token: str, order_id: str,
                        status: str, broker_order_id: str | None) -> bool:
        """Atomically finalize the order and acknowledge only the current lease owner."""
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            result = conn.execute(update(outbox).where(
                outbox.c.event_id == event_id,
                outbox.c.lock_token == lock_token,
                outbox.c.published_at.is_(None),
            ).values(published_at=now, locked_until=None, lock_token=None))
            if result.rowcount != 1:
                return False
            current = conn.execute(select(order_lifecycle_heads.c.status).where(
                order_lifecycle_heads.c.order_id == order_id
            )).scalar_one()
            target = status
            if current == "PROTECTIVE_EXIT_PENDING" and status == "SUBMISSION_UNKNOWN":
                target = "PROTECTIVE_EXIT_UNKNOWN"
            _journal_order_transition(
                conn, self.engine, order_id, target, "BROKER_SUBMISSION_ACKNOWLEDGED",
                "DISPATCH", broker_order_id=broker_order_id,
            )
            return True

    def block_protective_exit_before_dispatch(self, event_id: str, lock_token: str,
                                               order_id: str, reason: str,
                                               status: str = "PROTECTIVE_EXIT_BLOCKED") -> bool:
        """Stop a stale protective intent; a fresh position snapshot is required."""
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            result = conn.execute(update(outbox).where(
                outbox.c.event_id == event_id,
                outbox.c.lock_token == lock_token,
                outbox.c.published_at.is_(None),
            ).values(published_at=now, locked_until=None, lock_token=None,
                     last_error=reason[:2000]))
            if result.rowcount != 1:
                return False
            current = conn.execute(select(orders.c.status).where(
                orders.c.order_id == order_id
            )).scalar_one_or_none()
            if current != "PROTECTIVE_EXIT_PENDING":
                return False
            _journal_order_transition(conn, self.engine, order_id, status,
                "PROTECTIVE_EXIT_BLOCKED", "SAFETY_FENCE", payload={"reason": reason[:256]})
            return True

    def block_entry_before_dispatch(self, event_id: str, lock_token: str,
                                    order_id: str, reason: str, status: str = "SUBMISSION_BLOCKED") -> bool:
        """Atomically block an unsent entry after the safety fence rejects it."""
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            result = conn.execute(update(outbox).where(
                outbox.c.event_id == event_id,
                outbox.c.lock_token == lock_token,
                outbox.c.published_at.is_(None),
            ).values(published_at=now, locked_until=None, lock_token=None,
                     last_error=reason[:2000]))
            if result.rowcount != 1:
                return False
            current = conn.execute(select(orders.c.status).where(
                orders.c.order_id == order_id
            )).scalar_one_or_none()
            if current not in ("SUBMISSION_PENDING", "SUBMISSION_UNKNOWN"):
                return False
            _journal_order_transition(conn, self.engine, order_id, status,
                "ORDER_BLOCKED_BEFORE_DISPATCH", "SAFETY_FENCE",
                payload={"reason": reason[:256]})
            return True

    def acknowledge_outbox(self, event_id: str, lock_token: str) -> bool:
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            result = conn.execute(update(outbox).where(
                outbox.c.event_id == event_id,
                outbox.c.lock_token == lock_token,
                outbox.c.published_at.is_(None),
            ).values(published_at=now, locked_until=None, lock_token=None))
            return result.rowcount == 1

    def retry_outbox(self, event_id: str, lock_token: str, order_id: str,
                     delay_seconds: int, error: str, max_attempts: int) -> tuple[bool, bool]:
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            current = conn.execute(select(outbox.c.attempts).where(
                outbox.c.event_id == event_id,
                outbox.c.lock_token == lock_token,
                outbox.c.published_at.is_(None),
            )).scalar_one_or_none()
            if current is None:
                return False, False
            dead = current >= max_attempts
            values = {
                "locked_until": None, "lock_token": None,
                "last_error": error[:2000],
            }
            if dead:
                values["dead_lettered_at"] = now
            else:
                values["available_at"] = now + timedelta(seconds=delay_seconds)
            result = conn.execute(update(outbox).where(
                outbox.c.event_id == event_id,
                outbox.c.lock_token == lock_token,
                outbox.c.published_at.is_(None),
            ).values(**values))
            if result.rowcount == 1 and dead:
                current_status = conn.execute(select(order_lifecycle_heads.c.status).where(
                    order_lifecycle_heads.c.order_id == order_id
                )).scalar_one()
                target = ("PROTECTIVE_EXIT_UNKNOWN"
                          if current_status in ("PROTECTIVE_EXIT_PENDING",
                                                 "PROTECTIVE_EXIT_UNKNOWN")
                          else "SUBMISSION_UNKNOWN")
                _journal_order_transition(conn, self.engine, order_id,
                    target, "OUTBOX_RETRY_EXHAUSTED", "OUTBOX",
                    payload={"attempts": int(current), "error": error[:256]})
            return result.rowcount == 1, dead

    def reconcile_order(self, order_id: str, broker_order_id: str) -> bool:
        """Atomically apply broker truth and close any related unresolved outbox event."""
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            current = conn.execute(select(orders.c.status).where(
                orders.c.order_id == order_id
            )).scalar_one_or_none()
            if current not in ("SUBMISSION_PENDING", "SUBMISSION_UNKNOWN",
                               "PROTECTIVE_EXIT_UNKNOWN"):
                return False
            _journal_order_transition(conn, self.engine, order_id, "ACCEPTED",
                "BROKER_ORDER_RECONCILED", "BROKER_RECONCILIATION",
                broker_order_id=broker_order_id)
            conn.execute(update(outbox).where(
                outbox.c.aggregate_id == order_id,
                outbox.c.published_at.is_(None),
            ).values(
                published_at=now, locked_until=None, lock_token=None,
                dead_lettered_at=None,
            ))
            return True

    def apply_broker_order_transition(self, order_id: str, status: str, event_type: str,
                                      broker_order_id: str | None = None,
                                      payload: dict[str, Any] | None = None) -> bool:
        """Apply a broker-authoritative lifecycle fact and projection atomically.

        Use for fills, partial fills, cancellation, expiry and rejection. The journal's
        transition map rejects out-of-order or unsupported broker facts.
        """
        with self.engine.begin() as conn:
            exists = conn.execute(select(orders.c.order_id).where(
                orders.c.order_id == order_id
            )).scalar_one_or_none()
            if exists is None:
                return False
            return _journal_order_transition(
                conn, self.engine, order_id, status, event_type, "BROKER_RECONCILIATION",
                broker_order_id=broker_order_id, payload=payload or {},
            )

    def pending_outbox(self, limit: int = 100) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(outbox).where(
                outbox.c.published_at.is_(None),
                outbox.c.dead_lettered_at.is_(None),
            ).order_by(outbox.c.created_at).limit(limit)).mappings().all()
        return [dict(row) for row in rows]

    def dead_lettered_outbox(self, limit: int = 100) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(outbox).where(
                outbox.c.dead_lettered_at.is_not(None),
                outbox.c.published_at.is_(None),
            ).order_by(outbox.c.created_at).limit(limit)).mappings().all()
        return [dict(row) for row in rows]

    def close(self) -> None:
        self.engine.dispose()

class IdempotencyConflict(ValueError):
    """Same idempotency scope/key was presented with a different payload."""

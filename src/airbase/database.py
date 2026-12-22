"""Durable order and outbox persistence.

PostgreSQL is the production target. SQLite is for deterministic local tests only.
Broker/network calls must never occur inside these database transactions.
"""
from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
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

orders = Table(
    "orders", metadata,
    Column("order_id", Uuid(as_uuid=False), primary_key=True),
    Column("idempotency_key", Uuid(as_uuid=False), nullable=False),
    Column("payload_hash", String(64), nullable=False),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("direction", String(8), nullable=False),
    Column("quantity", Numeric(28, 12), nullable=False),
    Column("status", String(32), nullable=False),
    Column("broker_order_id", String(128)),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint(
        "account_id", "environment", "idempotency_key",
        name="uq_orders_account_environment_idempotency",
    ),
)

outbox = Table(
    "outbox_events", metadata,
    Column("event_id", Uuid(as_uuid=False), primary_key=True),
    Column("aggregate_id", Uuid(as_uuid=False), ForeignKey("orders.order_id"), nullable=False),
    Column("event_type", String(128), nullable=False),
    Column("payload", JSON().with_variant(JSONB(), "postgresql"), nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("published_at", DateTime(timezone=True)),
    Column("attempts", Integer, nullable=False, default=0),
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
    """SQLAlchemy repository with atomic order + outbox insertion."""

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
            self.engine = create_engine(url, future=True, pool_pre_ping=True)
        metadata.create_all(self.engine)

    def create_or_get(self, intent: Any, status: str) -> tuple[dict[str, Any], bool]:
        payload = canonical_payload(intent)
        digest = payload_digest(payload)
        order_id = str(uuid4())
        now = datetime.now(timezone.utc)
        row = {
            "order_id": order_id,
            "idempotency_key": str(intent.idempotency_key),
            "payload_hash": digest,
            **payload,
            "status": status,
            "broker_order_id": None,
            "created_at": now,
            "updated_at": now,
        }
        try:
            with self.engine.begin() as conn:
                conn.execute(insert(orders).values(**row))
                conn.execute(insert(outbox).values(
                    event_id=str(uuid4()), aggregate_id=order_id,
                    event_type="OrderSubmissionRequested",
                    payload={
                        "order_id": order_id, "client_order_id": order_id,
                        "idempotency_key": str(intent.idempotency_key), **payload,
                    },
                    created_at=now, published_at=None, attempts=0,
                ))
            return row, True
        except IntegrityError:
            # Unique constraint is the concurrency arbiter. Read after rollback.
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
            conn.execute(update(orders).where(
                orders.c.order_id == order_id
            ).values(
                status=status, broker_order_id=broker_order_id,
                updated_at=datetime.now(timezone.utc),
            ))

    def unresolved_orders(self) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(orders).where(
                orders.c.status.in_(["SUBMISSION_PENDING", "SUBMISSION_UNKNOWN"])
            )).mappings().all()
        return [dict(row) for row in rows]

    def pending_outbox(self, limit: int = 100) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(outbox).where(
                outbox.c.published_at.is_(None)
            ).order_by(outbox.c.created_at).limit(limit)).mappings().all()
        return [dict(row) for row in rows]

    def mark_outbox_published(self, order_id: str) -> None:
        with self.engine.begin() as conn:
            conn.execute(update(outbox).where(
                outbox.c.aggregate_id == order_id,
                outbox.c.published_at.is_(None),
            ).values(published_at=datetime.now(timezone.utc)))

    def close(self) -> None:
        self.engine.dispose()

class IdempotencyConflict(ValueError):
    """Same idempotency scope/key was presented with a different payload."""

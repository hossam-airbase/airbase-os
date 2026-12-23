"""Versioned OMS aggregate state and append-only lifecycle journal."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4
from sqlalchemy import insert, select, update
from sqlalchemy.exc import IntegrityError
from airbase.database import metadata, orders, order_lifecycle_heads, order_lifecycle_events

_ALLOWED = {
    "SUBMISSION_PENDING": frozenset({"ACCEPTED", "SUBMISSION_UNKNOWN", "REJECTED_BROKER", "SUBMISSION_BLOCKED", "MANUAL_RECONCILIATION"}),
    "SUBMISSION_UNKNOWN": frozenset({"ACCEPTED", "REJECTED_BROKER", "MANUAL_RECONCILIATION"}),
    "ACCEPTED": frozenset({"PARTIALLY_FILLED", "FILLED", "CANCEL_PENDING", "CANCELLED", "EXPIRED", "REJECTED_BROKER", "SUBMISSION_UNKNOWN"}),
    "PARTIALLY_FILLED": frozenset({"PARTIALLY_FILLED", "FILLED", "CANCEL_PENDING", "CANCELLED_PARTIAL", "SUBMISSION_UNKNOWN"}),
    "CANCEL_PENDING": frozenset({"PARTIALLY_FILLED", "FILLED", "CANCELLED", "CANCELLED_PARTIAL", "SUBMISSION_UNKNOWN"}),
    "MANUAL_RECONCILIATION": frozenset({"ACCEPTED", "REJECTED_BROKER", "PARTIALLY_FILLED", "FILLED", "CANCELLED", "CANCELLED_PARTIAL", "EXPIRED"}),
    "PROTECTIVE_EXIT_PENDING": frozenset({"ACCEPTED", "SUBMISSION_UNKNOWN", "PROTECTIVE_EXIT_UNKNOWN", "PROTECTIVE_EXIT_BLOCKED"}),
    "PROTECTIVE_EXIT_UNKNOWN": frozenset({"ACCEPTED", "PROTECTIVE_EXIT_BLOCKED", "MANUAL_RECONCILIATION"}),
}
_TERMINAL = frozenset({"SUBMISSION_BLOCKED", "REJECTED_BROKER", "CANCELLED", "CANCELLED_PARTIAL", "FILLED", "EXPIRED", "PROTECTIVE_EXIT_BLOCKED"})

class OrderLifecycleError(ValueError): pass
class IllegalOrderTransition(OrderLifecycleError): pass
class OrderVersionConflict(OrderLifecycleError): pass

class OrderLifecycleJournal:
    """Optimistically versioned order state with append-only event history."""
    def __init__(self, engine) -> None:
        self.engine = engine
        metadata.create_all(engine)

    def ensure_initialized(self, order: dict[str, Any], *, source: str = "OMS") -> None:
        """Idempotently seed version 1, repairing a concurrent initializer if needed."""
        now, order_id = datetime.now(timezone.utc), str(order["order_id"])
        try:
            with self.engine.begin() as conn:
                current = conn.execute(select(order_lifecycle_heads).where(
                    order_lifecycle_heads.c.order_id == order_id
                )).mappings().first()
                if current:
                    if current["status"] != order["status"]:
                        self._transition_in_transaction(
                            conn, order_id, int(current["aggregate_version"]),
                            str(order["status"]), "ORDER_STATUS_RECOVERED",
                            source="RECOVERY", actor="airbase-recovery",
                            payload={"recovered_from": "orders.status"},
                            correlation_id=None, causation_id=None,
                        )
                    return
                conn.execute(insert(order_lifecycle_heads).values(
                    order_id=order_id, aggregate_version=1,
                    status=str(order["status"]), updated_at=now,
                ))
                conn.execute(insert(order_lifecycle_events).values(
                    event_id=str(uuid4()), order_id=order_id, aggregate_version=1,
                    event_type="ORDER_PERSISTED", from_status=None,
                    to_status=str(order["status"]), source=source, actor="airbase-oms",
                    correlation_id=None, causation_id=None,
                    payload={"idempotency_key": str(order["idempotency_key"]),
                             "account_id": str(order["account_id"]),
                             "environment": str(order["environment"])},
                    occurred_at=now,
                ))
        except IntegrityError:
            # Another request may have won the unique order_id/version insert race.
            with self.engine.connect() as conn:
                current = conn.execute(select(order_lifecycle_heads).where(
                    order_lifecycle_heads.c.order_id == order_id
                )).mappings().first()
            if current is None:
                raise
            if current["status"] != order["status"]:
                self.ensure_initialized(order, source="RECOVERY")

    def transition(self, order_id: str, expected_version: int, to_status: str, event_type: str, *,
                   source: str, actor: str = "airbase-oms", payload: dict[str, Any] | None = None,
                   correlation_id: str | None = None, causation_id: str | None = None) -> int:
        if not event_type or not source or not actor: raise ValueError("event_type, source and actor are required")
        with self.engine.begin() as conn:
            return self._transition_in_transaction(conn, order_id, expected_version, to_status, event_type,
                source=source, actor=actor, payload=payload or {}, correlation_id=correlation_id, causation_id=causation_id)

    def _transition_in_transaction(self, conn, order_id, expected_version, to_status, event_type, *,
                                   source, actor, payload, correlation_id, causation_id):
        stmt = select(order_lifecycle_heads).where(order_lifecycle_heads.c.order_id == order_id)
        if self.engine.dialect.name == "postgresql": stmt = stmt.with_for_update()
        head = conn.execute(stmt).mappings().first()
        if head is None: raise OrderLifecycleError(f"Lifecycle head not initialized for {order_id}")
        version, current = int(head["aggregate_version"]), str(head["status"])
        if version != expected_version: raise OrderVersionConflict(f"Expected order version {expected_version}; current version is {version}")
        if current in _TERMINAL or to_status not in _ALLOWED.get(current, frozenset()):
            raise IllegalOrderTransition(f"Illegal order transition: {current} -> {to_status}")
        now, next_version = datetime.now(timezone.utc), version + 1
        changed = conn.execute(update(order_lifecycle_heads).where(
            order_lifecycle_heads.c.order_id == order_id,
            order_lifecycle_heads.c.aggregate_version == version,
        ).values(aggregate_version=next_version, status=to_status, updated_at=now))
        if changed.rowcount != 1: raise OrderVersionConflict("Concurrent lifecycle transition won the version race")
        conn.execute(update(orders).where(orders.c.order_id == order_id).values(status=to_status, updated_at=now))
        conn.execute(insert(order_lifecycle_events).values(
            event_id=str(uuid4()), order_id=order_id, aggregate_version=next_version,
            event_type=event_type, from_status=current, to_status=to_status, source=source,
            actor=actor, correlation_id=correlation_id, causation_id=causation_id,
            payload=payload, occurred_at=now,
        ))
        return next_version

    def record_projection_transition(self, order: dict[str, Any], *, source: str,
                                      event_type: str = "ORDER_STATUS_OBSERVED") -> int | None:
        """Journal an already-committed broker/repository projection update."""
        order_id, target = str(order["order_id"]), str(order["status"])
        with self.engine.begin() as conn:
            stmt = select(order_lifecycle_heads).where(order_lifecycle_heads.c.order_id == order_id)
            if self.engine.dialect.name == "postgresql":
                stmt = stmt.with_for_update()
            head = conn.execute(stmt).mappings().first()
            if head is None:
                raise OrderLifecycleError(f"Lifecycle head not initialized for {order_id}")
            if str(head["status"]) == target:
                return None
            return self._transition_in_transaction(
                conn, order_id, int(head["aggregate_version"]), target, event_type,
                source=source, actor="airbase-outbox-worker",
                payload={"broker_order_id": order.get("broker_order_id")},
                correlation_id=None, causation_id=None,
            )

    def events(self, order_id: str) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(order_lifecycle_events).where(order_lifecycle_events.c.order_id == order_id).order_by(order_lifecycle_events.c.aggregate_version)).mappings().all()
        return [dict(row) for row in rows]

    def reconcile_all(self) -> int:
        with self.engine.connect() as conn: rows = conn.execute(select(orders)).mappings().all()
        repaired = 0
        for row in rows:
            before = len(self.events(str(row["order_id"])))
            self.ensure_initialized(dict(row), source="RECOVERY")
            if len(self.events(str(row["order_id"]))) > before: repaired += 1
        return repaired

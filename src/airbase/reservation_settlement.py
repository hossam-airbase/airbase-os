"""Broker-fill-backed lifecycle for exposure reservations.

A reservation remains in account headroom until broker position reconciliation
confirms the fill is reflected in the account exposure snapshot.
"""
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import (
    Column, DateTime, MetaData, Numeric, String, Table, UniqueConstraint,
    insert, select, update, Uuid, func,
)
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from airbase.safety import reservations
from airbase.position_ledger import reconciliation_runs

metadata = MetaData()
settlements = Table(
    "risk_reservation_settlements", metadata,
    Column("settlement_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("order_id", Uuid(as_uuid=False), nullable=False),
    Column("broker_fill_id", String(160), nullable=False),
    Column("fill_notional", Numeric(28, 12), nullable=False),
    Column("recorded_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint("account_id", "environment", "broker_fill_id",
                     name="uq_risk_reservation_fill_settlement"),
)


class FillBackedReservationSettlement:
    def __init__(self, engine):
        self.engine = engine
        metadata.create_all(engine)

    def record_fill(self, account_id, environment, order_id, broker_fill_id,
                    fill_notional: Decimal, *, order_terminal: bool = False) -> bool:
        amount = Decimal(str(fill_notional))
        if amount <= 0 or not broker_fill_id:
            raise ValueError("Positive fill notional and broker fill ID are required.")
        now = datetime.now(timezone.utc)
        with self.engine.begin() as conn:
            hold = conn.execute(select(reservations).where(
                reservations.c.account_id == account_id,
                reservations.c.environment == environment,
                reservations.c.order_id == order_id,
            ).with_for_update()).mappings().first()
            if hold is None:
                return False
            values = dict(settlement_id=str(uuid4()), account_id=account_id,
                environment=environment, order_id=order_id,
                broker_fill_id=broker_fill_id, fill_notional=amount, recorded_at=now)
            dialect = self.engine.dialect.name
            if dialect == "postgresql":
                inserted_id = conn.execute(
                    pg_insert(settlements).values(**values)
                    .on_conflict_do_nothing(
                        index_elements=[settlements.c.account_id,
                                        settlements.c.environment,
                                        settlements.c.broker_fill_id])
                    .returning(settlements.c.settlement_id)
                ).scalar_one_or_none()
            elif dialect == "sqlite":
                inserted_id = conn.execute(
                    sqlite_insert(settlements).values(**values)
                    .on_conflict_do_nothing(
                        index_elements=[settlements.c.account_id,
                                        settlements.c.environment,
                                        settlements.c.broker_fill_id])
                    .returning(settlements.c.settlement_id)
                ).scalar_one_or_none()
            else:
                inserted_id = conn.execute(
                    insert(settlements).values(**values)
                    .returning(settlements.c.settlement_id)
                ).scalar_one_or_none()
            # RETURNING is authoritative for INSERT .. ON CONFLICT outcome;
            # DBAPI rowcount is not used as an insertion signal.
            if inserted_id is None:
                prior_fill = conn.execute(select(settlements).where(
                    settlements.c.account_id == account_id,
                    settlements.c.environment == environment,
                    settlements.c.broker_fill_id == broker_fill_id,
                )).mappings().first()
                if prior_fill is None:
                    raise RuntimeError("Fill settlement insert conflict without existing broker fill.")
                if (prior_fill["order_id"] != order_id
                        or Decimal(str(prior_fill["fill_notional"])) != amount):
                    raise ValueError("Broker fill reference reused with conflicting settlement payload.")
                return False
            cumulative = conn.execute(select(func.coalesce(
                func.sum(settlements.c.fill_notional), 0
            )).where(settlements.c.order_id == order_id)).scalar_one()
            if (Decimal(str(cumulative)) > Decimal(str(hold["notional"]))
                    or hold["status"] in ("RELEASED", "CONSUMED", "EXPIRED",
                                          "SETTLEMENT_EXCEPTION")):
                next_status = "SETTLEMENT_EXCEPTION"
            else:
                next_status = ("SETTLED_PENDING_RECONCILIATION" if order_terminal
                               else "PARTIALLY_FILLED")
            conn.execute(update(reservations).where(
                reservations.c.reservation_id == hold["reservation_id"],
            ).values(status=next_status))
        return True

    def mark_order_terminal(self, order_id) -> bool:
        """Mark a reservation for reconciliation after broker confirms terminal state."""
        with self.engine.begin() as conn:
            hold = conn.execute(select(reservations).where(
                reservations.c.order_id == order_id
            ).with_for_update()).mappings().first()
            if hold is None or hold["status"] not in ("SUBMITTING", "PARTIALLY_FILLED"):
                return False
            result = conn.execute(update(reservations).where(
                reservations.c.reservation_id == hold["reservation_id"],
                reservations.c.status.in_(["SUBMITTING", "PARTIALLY_FILLED"]),
            ).values(status="SETTLED_PENDING_RECONCILIATION"))
        return result.rowcount == 1

    def confirm_position_reconciled(self, order_id, reconciliation_run_id) -> bool:
        """Consume only against a persisted MATCHED broker-position reconciliation run."""
        with self.engine.begin() as conn:
            hold = conn.execute(select(reservations).where(
                reservations.c.order_id == order_id
            ).with_for_update()).mappings().first()
            if hold is None or hold["status"] != "SETTLED_PENDING_RECONCILIATION":
                return False
            matched_run = conn.execute(select(reconciliation_runs).where(
                reconciliation_runs.c.run_id == reconciliation_run_id,
                reconciliation_runs.c.account_id == hold["account_id"],
                reconciliation_runs.c.environment == hold["environment"],
                reconciliation_runs.c.status == "MATCHED",
            )).mappings().first()
            if matched_run is None:
                return False
            latest_fill_at = conn.execute(select(func.max(
                settlements.c.recorded_at
            )).where(settlements.c.order_id == order_id)).scalar_one()
            if latest_fill_at is None:
                return False
            run_started = matched_run["started_at"]
            if run_started.tzinfo is None:
                run_started = run_started.replace(tzinfo=timezone.utc)
            if latest_fill_at.tzinfo is None:
                latest_fill_at = latest_fill_at.replace(tzinfo=timezone.utc)
            if run_started < latest_fill_at:
                return False
            has_fill = conn.execute(select(settlements.c.settlement_id).where(
                settlements.c.order_id == order_id).limit(1)).first()
            if not has_fill:
                return False
            result = conn.execute(update(reservations).where(
                reservations.c.reservation_id == hold["reservation_id"],
                reservations.c.status == "SETTLED_PENDING_RECONCILIATION",
            ).values(status="CONSUMED"))
        return result.rowcount == 1

    def release_confirmed_unfilled(self, order_id) -> bool:
        """Release only after broker truth confirms rejection/cancellation and zero fills."""
        with self.engine.begin() as conn:
            hold = conn.execute(select(reservations).where(
                reservations.c.order_id == order_id
            ).with_for_update()).mappings().first()
            if hold is None or hold["status"] not in ("SUBMITTING", "ACTIVE"):
                return False
            has_fill = conn.execute(select(settlements.c.settlement_id).where(
                settlements.c.order_id == order_id).limit(1)).first()
            if has_fill:
                return False
            result = conn.execute(update(reservations).where(
                reservations.c.reservation_id == hold["reservation_id"],
                reservations.c.status.in_(["SUBMITTING", "ACTIVE"]),
            ).values(status="RELEASED"))
        return result.rowcount == 1

"""Broker-fill-backed lifecycle for exposure reservations.

A reservation remains in account headroom until broker position reconciliation
confirms the fill is reflected in the account exposure snapshot.
"""
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import (
    Column, DateTime, MetaData, Numeric, String, Table, UniqueConstraint,
    insert, select, update,
)
from sqlalchemy.exc import IntegrityError

from airbase.safety import reservations

metadata = MetaData()
settlements = Table(
    "risk_reservation_settlements", metadata,
    Column("settlement_id", String(36), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("order_id", String(36), nullable=False),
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
            )).mappings().first()
            if hold is None:
                return False
            try:
                conn.execute(insert(settlements).values(
                    settlement_id=str(uuid4()), account_id=account_id,
                    environment=environment, order_id=order_id,
                    broker_fill_id=broker_fill_id, fill_notional=amount,
                    recorded_at=now,
                ))
            except IntegrityError:
                return False
            conn.execute(update(reservations).where(
                reservations.c.reservation_id == hold["reservation_id"],
            ).values(status=("SETTLED_PENDING_RECONCILIATION" if order_terminal
                             else "PARTIALLY_FILLED")))
        return True

    def confirm_position_reconciled(self, order_id) -> bool:
        """Only call after broker positions include all fills for this order."""
        with self.engine.begin() as conn:
            has_fill = conn.execute(select(settlements.c.settlement_id).where(
                settlements.c.order_id == order_id).limit(1)).first()
            if not has_fill:
                return False
            result = conn.execute(update(reservations).where(
                reservations.c.order_id == order_id,
                reservations.c.status == "SETTLED_PENDING_RECONCILIATION",
            ).values(status="CONSUMED"))
        return result.rowcount == 1

    def release_confirmed_unfilled(self, order_id) -> bool:
        """Release only after broker truth confirms rejection/cancellation and zero fills."""
        with self.engine.begin() as conn:
            has_fill = conn.execute(select(settlements.c.settlement_id).where(
                settlements.c.order_id == order_id).limit(1)).first()
            if has_fill:
                return False
            result = conn.execute(update(reservations).where(
                reservations.c.order_id == order_id,
                reservations.c.status.in_(["SUBMITTING", "ACTIVE"]),
            ).values(status="RELEASED"))
        return result.rowcount == 1

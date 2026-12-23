"""Append-only fill ledger, position projection and account reconciliation.

All quantities and monetary values use Decimal/NUMERIC. Broker snapshots are
observations, never silently overwritten into the immutable execution ledger.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from enum import StrEnum
import json
from typing import Any
from uuid import uuid4

from sqlalchemy import (
    DateTime, Integer, JSON, MetaData, Numeric, String, Table, Column, UniqueConstraint,
    Uuid, and_, func, insert, select, update,
)
from sqlalchemy.dialects.postgresql import JSONB, insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

ledger_metadata = MetaData()
ledger_json_type = JSON().with_variant(JSONB(), "postgresql")

fills = Table(
    "fills", ledger_metadata,
    Column("fill_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("order_id", Uuid(as_uuid=False)),
    Column("broker_fill_id", String(160), nullable=False),
    Column("direction", String(8), nullable=False),
    Column("quantity", Numeric(28, 12), nullable=False),
    Column("price", Numeric(28, 12), nullable=False),
    Column("commission", Numeric(28, 12), nullable=False),
    Column("currency", String(12), nullable=False),
    Column("executed_at", DateTime(timezone=True), nullable=False),
    Column("ingested_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint("account_id", "environment", "broker_fill_id",
                     name="uq_fills_broker_reference"),
)


fill_corrections = Table(
    "fill_corrections", ledger_metadata,
    Column("correction_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("original_broker_fill_id", String(160), nullable=False),
    Column("broker_correction_id", String(160), nullable=False),
    Column("action", String(12), nullable=False),
    Column("replacement_direction", String(8)),
    Column("replacement_quantity", Numeric(28, 12)),
    Column("replacement_price", Numeric(28, 12)),
    Column("replacement_commission", Numeric(28, 12)),
    Column("reason", String, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    Column("recorded_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint("account_id", "environment", "broker_correction_id",
                     name="uq_fill_correction_reference"),
    UniqueConstraint("account_id", "environment", "original_broker_fill_id",
                     name="uq_fill_single_effective_correction"),
)

position_events = Table(
    "position_events", ledger_metadata,
    Column("event_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("source_event_key", String(200), nullable=False),
    Column("event_type", String(32), nullable=False),
    Column("payload", ledger_json_type, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    Column("recorded_at", DateTime(timezone=True), nullable=False),
    UniqueConstraint("account_id", "environment", "source_event_key",
                     name="uq_position_event_source"),
)

positions = Table(
    "positions", ledger_metadata,
    Column("account_id", String(128), primary_key=True),
    Column("environment", String(16), primary_key=True),
    Column("instrument", String(64), primary_key=True),
    Column("net_quantity", Numeric(28, 12), nullable=False),
    Column("average_entry_price", Numeric(28, 12), nullable=False),
    Column("realized_pnl", Numeric(28, 12), nullable=False),
    Column("fees_total", Numeric(28, 12), nullable=False),
    Column("financing_total", Numeric(28, 12), nullable=False),
    Column("version", Integer, nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
)

account_snapshots = Table(
    "account_snapshots", ledger_metadata,
    Column("snapshot_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("currency", String(12), nullable=False),
    Column("balance", Numeric(28, 12), nullable=False),
    Column("equity", Numeric(28, 12), nullable=False),
    Column("available_funds", Numeric(28, 12), nullable=False),
    Column("margin_used", Numeric(28, 12), nullable=False),
    Column("captured_at", DateTime(timezone=True), nullable=False),
    Column("recorded_at", DateTime(timezone=True), nullable=False),
)


broker_position_snapshot_batches = Table(
    "broker_position_snapshot_batches", ledger_metadata,
    Column("batch_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("captured_at", DateTime(timezone=True), nullable=False),
    Column("recorded_at", DateTime(timezone=True), nullable=False),
)

broker_position_snapshots = Table(
    "broker_position_snapshots", ledger_metadata,
    Column("snapshot_id", Uuid(as_uuid=False), primary_key=True),
    Column("batch_id", Uuid(as_uuid=False), nullable=False),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("net_quantity", Numeric(28, 12), nullable=False),
    Column("average_entry_price", Numeric(28, 12), nullable=False),
    Column("captured_at", DateTime(timezone=True), nullable=False),
    Column("recorded_at", DateTime(timezone=True), nullable=False),
)

reconciliation_runs = Table(
    "reconciliation_runs", ledger_metadata,
    Column("run_id", Uuid(as_uuid=False), primary_key=True),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("status", String(24), nullable=False),
    Column("started_at", DateTime(timezone=True), nullable=False),
    Column("completed_at", DateTime(timezone=True)),
    Column("discrepancy_count", Integer, nullable=False),
)

reconciliation_discrepancies = Table(
    "reconciliation_discrepancies", ledger_metadata,
    Column("discrepancy_id", Uuid(as_uuid=False), primary_key=True),
    Column("run_id", Uuid(as_uuid=False), nullable=False),
    Column("account_id", String(128), nullable=False),
    Column("environment", String(16), nullable=False),
    Column("instrument", String(64), nullable=False),
    Column("discrepancy_type", String(40), nullable=False),
    Column("local_quantity", Numeric(28, 12), nullable=False),
    Column("broker_quantity", Numeric(28, 12), nullable=False),
    Column("status", String(16), nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)


def _decimal(value: Any) -> Decimal:
    return value if isinstance(value, Decimal) else Decimal(str(value))


def _now() -> datetime:
    return datetime.now(timezone.utc)


@dataclass(frozen=True)
class FillInput:
    account_id: str
    environment: str
    instrument: str
    broker_fill_id: str
    direction: str
    quantity: Decimal
    price: Decimal
    commission: Decimal = Decimal("0")
    currency: str = "USD"
    executed_at: datetime | None = None
    order_id: str | None = None
    account_notional: Decimal | None = None

    def __post_init__(self) -> None:
        if self.environment not in {"DEMO", "LIVE"}:
            raise ValueError("Unsupported account environment.")
        if self.direction not in {"BUY", "SELL"}:
            raise ValueError("Fill direction must be BUY or SELL.")
        if not self.account_id or not self.instrument or not self.broker_fill_id:
            raise ValueError("Account, instrument and broker fill reference are required.")
        if _decimal(self.quantity) <= 0 or _decimal(self.price) <= 0:
            raise ValueError("Fill quantity and price must be positive.")
        if self.account_notional is not None and _decimal(self.account_notional) <= 0:
            raise ValueError("Broker account-currency fill notional must be positive.")



@dataclass(frozen=True)
class FillCorrectionInput:
    account_id: str
    environment: str
    instrument: str
    original_broker_fill_id: str
    broker_correction_id: str
    action: str
    reason: str
    replacement_direction: str | None = None
    replacement_quantity: Decimal | None = None
    replacement_price: Decimal | None = None
    replacement_commission: Decimal = Decimal("0")
    occurred_at: datetime | None = None

    def __post_init__(self) -> None:
        if self.environment not in {"DEMO", "LIVE"}:
            raise ValueError("Unsupported account environment.")
        if self.action not in {"VOID", "REPLACE"}:
            raise ValueError("Correction action must be VOID or REPLACE.")
        if not all((self.account_id, self.instrument, self.original_broker_fill_id,
                    self.broker_correction_id, self.reason)):
            raise ValueError("Correction identity and reason are required.")
        if self.action == "REPLACE":
            if self.replacement_direction not in {"BUY", "SELL"}:
                raise ValueError("Replacement direction must be BUY or SELL.")
            if self.replacement_quantity is None or _decimal(self.replacement_quantity) <= 0:
                raise ValueError("Replacement quantity must be positive.")
            if self.replacement_price is None or _decimal(self.replacement_price) <= 0:
                raise ValueError("Replacement price must be positive.")
            if _decimal(self.replacement_commission) < 0:
                raise ValueError("Replacement commission cannot be negative.")
        elif any(value is not None for value in (
            self.replacement_direction, self.replacement_quantity, self.replacement_price
        )):
            raise ValueError("VOID corrections cannot contain replacement values.")


@dataclass(frozen=True)
class PositionView:
    account_id: str
    environment: str
    instrument: str
    net_quantity: Decimal
    average_entry_price: Decimal
    realized_pnl: Decimal
    unrealized_pnl: Decimal
    fees_total: Decimal
    financing_total: Decimal
    gross_notional: Decimal
    net_notional: Decimal
    version: int


@dataclass(frozen=True)
class ExposureSummary:
    account_id: str
    environment: str
    gross_notional: Decimal
    net_notional: Decimal
    unrealized_pnl: Decimal
    position_count: int


@dataclass(frozen=True)
class ReconciliationResult:
    run_id: str
    status: str
    discrepancy_count: int


class ManagementState(StrEnum):
    ACTIVE = "ACTIVE"
    DEGRADED = "DEGRADED"
    EXIT_ONLY = "EXIT_ONLY"


class PositionLedgerRepository:
    def __init__(self, engine: Engine, reservation_settlement=None):
        self.engine = engine
        self.reservation_settlement = reservation_settlement
        ledger_metadata.create_all(engine)

    def record_fill(self, fill: FillInput, source_event_key: str | None = None) -> bool:
        """Append a unique fill and atomically advance its average-cost projection."""
        now = _now()
        fill_id = str(uuid4())
        source_key = source_event_key or f"fill:{fill.broker_fill_id}"
        q = _decimal(fill.quantity)
        price = _decimal(fill.price)
        commission = _decimal(fill.commission)
        delta = q if fill.direction == "BUY" else -q
        try:
            with self.engine.begin() as conn:
                conn.execute(insert(fills).values(
                    fill_id=fill_id, account_id=fill.account_id,
                    environment=fill.environment, instrument=fill.instrument,
                    order_id=fill.order_id, broker_fill_id=fill.broker_fill_id,
                    direction=fill.direction, quantity=q, price=price,
                    commission=commission, currency=fill.currency,
                    executed_at=fill.executed_at or now, ingested_at=now,
                ))
                conn.execute(insert(position_events).values(
                    event_id=str(uuid4()), account_id=fill.account_id,
                    environment=fill.environment, instrument=fill.instrument,
                    source_event_key=source_key, event_type="FILL",
                    payload={
                        "fill_id": fill_id, "broker_fill_id": fill.broker_fill_id,
                        "direction": fill.direction, "quantity": str(q),
                        "price": str(price), "commission": str(commission),
                    },
                    occurred_at=fill.executed_at or now, recorded_at=now,
                ))

                seed = {
                    "account_id": fill.account_id, "environment": fill.environment,
                    "instrument": fill.instrument, "net_quantity": Decimal("0"),
                    "average_entry_price": Decimal("0"), "realized_pnl": Decimal("0"),
                    "fees_total": Decimal("0"), "financing_total": Decimal("0"),
                    "version": 0, "updated_at": now,
                }
                dialect = self.engine.dialect.name
                if dialect == "postgresql":
                    conn.execute(pg_insert(positions).values(**seed).on_conflict_do_nothing())
                elif dialect == "sqlite":
                    conn.execute(sqlite_insert(positions).values(**seed).on_conflict_do_nothing())
                else:
                    if conn.execute(select(positions.c.account_id).where(and_(
                        positions.c.account_id == fill.account_id,
                        positions.c.environment == fill.environment,
                        positions.c.instrument == fill.instrument,
                    ))).first() is None:
                        conn.execute(insert(positions).values(**seed))

                stmt = select(positions).where(and_(
                    positions.c.account_id == fill.account_id,
                    positions.c.environment == fill.environment,
                    positions.c.instrument == fill.instrument,
                )).with_for_update()
                old = conn.execute(stmt).mappings().one()
                old_q = _decimal(old["net_quantity"])
                old_avg = _decimal(old["average_entry_price"])
                old_realized = _decimal(old["realized_pnl"])
                new_q = old_q + delta
                realized_delta = Decimal("0")

                if old_q == 0 or (old_q > 0 and delta > 0) or (old_q < 0 and delta < 0):
                    new_avg = ((abs(old_q) * old_avg + abs(delta) * price) /
                               (abs(old_q) + abs(delta)))
                else:
                    closed = min(abs(old_q), abs(delta))
                    realized_delta = closed * (price - old_avg) * (Decimal("1") if old_q > 0 else Decimal("-1"))
                    if new_q == 0:
                        new_avg = Decimal("0")
                    elif (new_q > 0) != (old_q > 0):
                        new_avg = price
                    else:
                        new_avg = old_avg

                conn.execute(update(positions).where(and_(
                    positions.c.account_id == fill.account_id,
                    positions.c.environment == fill.environment,
                    positions.c.instrument == fill.instrument,
                )).values(
                    net_quantity=new_q, average_entry_price=new_avg,
                    realized_pnl=old_realized + realized_delta,
                    fees_total=_decimal(old["fees_total"]) + commission,
                    version=old["version"] + 1, updated_at=now,
                ))
            inserted = True
        except IntegrityError:
            # Only an identical broker fill is a harmless replay. A reused broker
            # identity with changed economics is a broker-truth conflict and must
            # never be silently treated as a duplicate.
            with self.engine.connect() as conn:
                existing = conn.execute(select(fills).where(and_(
                    fills.c.account_id == fill.account_id,
                    fills.c.environment == fill.environment,
                    fills.c.broker_fill_id == fill.broker_fill_id,
                ))).mappings().first()
            if existing is None:
                # The integrity failure came from another constraint (for example
                # a conflicting source-event key); preserve the original failure.
                raise
            expected = {
                "instrument": fill.instrument,
                "direction": fill.direction,
                "quantity": q,
                "price": price,
                "commission": commission,
                "currency": fill.currency,
            }
            if fill.order_id is not None:
                expected["order_id"] = str(fill.order_id)
            for field, value in expected.items():
                actual = existing[field]
                if field == "order_id" and actual is not None:
                    actual = str(actual)
                elif field in {"quantity", "price", "commission"}:
                    actual = _decimal(actual)
                if actual != value:
                    raise ValueError(
                        "Broker fill reference reused with conflicting "
                        f"ledger payload ({field})."
                    )
            if fill.executed_at is not None:
                actual_time = existing["executed_at"]
                expected_time = fill.executed_at
                if actual_time.tzinfo is None:
                    actual_time = actual_time.replace(tzinfo=timezone.utc)
                if expected_time.tzinfo is None:
                    expected_time = expected_time.replace(tzinfo=timezone.utc)
                if actual_time.astimezone(timezone.utc) != expected_time.astimezone(timezone.utc):
                    raise ValueError(
                        "Broker fill reference reused with conflicting ledger payload (executed_at)."
                    )
            inserted = False
        # Settlement is deliberately replayed even for duplicate fill delivery:
        # this closes the crash window between ledger commit and reservation update.
        if self.reservation_settlement is not None and fill.order_id is not None:
            self.reservation_settlement.record_fill(
                fill.account_id, fill.environment, fill.order_id,
                fill.broker_fill_id, fill.account_notional,
            ) if fill.account_notional is not None else None
        return inserted


    def record_fill_correction(self, correction: FillCorrectionInput) -> bool:
        """Append a broker correction and rebuild its position without mutating source fills."""
        now = _now()
        try:
            with self.engine.begin() as conn:
                original = conn.execute(select(fills).where(and_(
                    fills.c.account_id == correction.account_id,
                    fills.c.environment == correction.environment,
                    fills.c.instrument == correction.instrument,
                    fills.c.broker_fill_id == correction.original_broker_fill_id,
                )).with_for_update()).mappings().first()
                if original is None:
                    raise ValueError("Correction references an unknown broker fill.")
                conn.execute(insert(fill_corrections).values(
                    correction_id=str(uuid4()), account_id=correction.account_id,
                    environment=correction.environment, instrument=correction.instrument,
                    original_broker_fill_id=correction.original_broker_fill_id,
                    broker_correction_id=correction.broker_correction_id,
                    action=correction.action,
                    replacement_direction=correction.replacement_direction,
                    replacement_quantity=(
                        _decimal(correction.replacement_quantity)
                        if correction.replacement_quantity is not None else None
                    ),
                    replacement_price=(
                        _decimal(correction.replacement_price)
                        if correction.replacement_price is not None else None
                    ),
                    replacement_commission=(
                        _decimal(correction.replacement_commission)
                        if correction.action == "REPLACE" else None
                    ),
                    reason=correction.reason,
                    occurred_at=correction.occurred_at or now, recorded_at=now,
                ))
                conn.execute(insert(position_events).values(
                    event_id=str(uuid4()), account_id=correction.account_id,
                    environment=correction.environment, instrument=correction.instrument,
                    source_event_key=f"correction:{correction.broker_correction_id}",
                    event_type="FILL_CORRECTION",
                    payload={
                        "original_broker_fill_id": correction.original_broker_fill_id,
                        "broker_correction_id": correction.broker_correction_id,
                        "action": correction.action, "reason": correction.reason,
                    },
                    occurred_at=correction.occurred_at or now, recorded_at=now,
                ))
                self._rebuild_position_projection(
                    conn, correction.account_id, correction.environment,
                    correction.instrument, now,
                )
            return True
        except IntegrityError:
            # Treat only an already-recorded broker correction reference as a
            # duplicate delivery. Do not disguise FK/check/schema defects.
            with self.engine.connect() as conn:
                existing = conn.execute(select(fill_corrections.c.correction_id).where(and_(
                    fill_corrections.c.account_id == correction.account_id,
                    fill_corrections.c.environment == correction.environment,
                    fill_corrections.c.broker_correction_id == correction.broker_correction_id,
                ))).first()
            if existing is not None:
                return False
            raise

    def _rebuild_position_projection(self, conn, account_id: str,
                                     environment: str, instrument: str,
                                     now: datetime) -> None:
        """Replay immutable fills, correction instructions and financing events."""
        conn.execute(select(positions).where(and_(
            positions.c.account_id == account_id,
            positions.c.environment == environment,
            positions.c.instrument == instrument,
        )).with_for_update()).mappings().first()
        fill_rows = conn.execute(select(fills).where(and_(
            fills.c.account_id == account_id,
            fills.c.environment == environment,
            fills.c.instrument == instrument,
        ))).mappings().all()
        corrections = conn.execute(select(fill_corrections).where(and_(
            fill_corrections.c.account_id == account_id,
            fill_corrections.c.environment == environment,
            fill_corrections.c.instrument == instrument,
        )).order_by(fill_corrections.c.occurred_at, fill_corrections.c.correction_id)).mappings().all()
        correction_by_fill = {}
        for item in corrections:
            correction_by_fill[item["original_broker_fill_id"]] = item

        replay = []
        for row in fill_rows:
            correction = correction_by_fill.get(row["broker_fill_id"])
            if correction is not None and correction["action"] == "VOID":
                continue
            direction = row["direction"]
            quantity = _decimal(row["quantity"])
            price = _decimal(row["price"])
            commission = _decimal(row["commission"])
            if correction is not None and correction["action"] == "REPLACE":
                direction = correction["replacement_direction"]
                quantity = _decimal(correction["replacement_quantity"])
                price = _decimal(correction["replacement_price"])
                commission = _decimal(correction["replacement_commission"])
            replay.append((
                row["executed_at"], str(row["fill_id"]), "FILL",
                direction, quantity, price, commission, Decimal("0"),
            ))

        finance_rows = conn.execute(select(position_events).where(and_(
            position_events.c.account_id == account_id,
            position_events.c.environment == environment,
            position_events.c.instrument == instrument,
            position_events.c.event_type == "FINANCING",
        ))).mappings().all()
        for row in finance_rows:
            replay.append((
                row["occurred_at"], row["source_event_key"], "FINANCING",
                None, Decimal("0"), Decimal("0"), Decimal("0"),
                _decimal(row["payload"]["amount"]),
            ))
        replay.sort(key=lambda item: (item[0], item[1]))

        net_q = avg = realized = fees = financing = Decimal("0")
        for _, _, kind, direction, quantity, price, commission, finance in replay:
            if kind == "FINANCING":
                financing += finance
                continue
            delta = quantity if direction == "BUY" else -quantity
            new_q = net_q + delta
            if net_q == 0 or (net_q > 0 and delta > 0) or (net_q < 0 and delta < 0):
                avg = ((abs(net_q) * avg + abs(delta) * price) /
                       (abs(net_q) + abs(delta)))
            else:
                closed = min(abs(net_q), abs(delta))
                realized += closed * (price - avg) * (
                    Decimal("1") if net_q > 0 else Decimal("-1")
                )
                if new_q == 0:
                    avg = Decimal("0")
                elif (new_q > 0) != (net_q > 0):
                    avg = price
            net_q = new_q
            fees += commission

        conn.execute(update(positions).where(and_(
            positions.c.account_id == account_id,
            positions.c.environment == environment,
            positions.c.instrument == instrument,
        )).values(
            net_quantity=net_q, average_entry_price=avg,
            realized_pnl=realized, fees_total=fees,
            financing_total=financing,
            version=positions.c.version + 1, updated_at=now,
        ))

    def record_financing(self, account_id: str, environment: str, instrument: str,
                         amount: Decimal, source_event_key: str,
                         occurred_at: datetime | None = None) -> bool:
        """Record signed financing (credit positive, debit negative) idempotently."""
        now = _now()
        amount = _decimal(amount)
        try:
            with self.engine.begin() as conn:
                conn.execute(insert(position_events).values(
                    event_id=str(uuid4()), account_id=account_id,
                    environment=environment, instrument=instrument,
                    source_event_key=source_event_key, event_type="FINANCING",
                    payload={"amount": str(amount)},
                    occurred_at=occurred_at or now, recorded_at=now,
                ))
                result = conn.execute(update(positions).where(and_(
                    positions.c.account_id == account_id,
                    positions.c.environment == environment,
                    positions.c.instrument == instrument,
                )).values(
                    financing_total=positions.c.financing_total + amount,
                    version=positions.c.version + 1, updated_at=now,
                ))
                if result.rowcount != 1:
                    raise ValueError("Cannot post financing to a missing position projection.")
            return True
        except IntegrityError:
            return False

    def get_position(self, account_id: str, environment: str,
                     instrument: str, mark_price: Decimal) -> PositionView | None:
        with self.engine.connect() as conn:
            row = conn.execute(select(positions).where(and_(
                positions.c.account_id == account_id,
                positions.c.environment == environment,
                positions.c.instrument == instrument,
            ))).mappings().first()
        if row is None:
            return None
        q = _decimal(row["net_quantity"])
        avg = _decimal(row["average_entry_price"])
        mark = _decimal(mark_price)
        unrealized = q * (mark - avg)
        net_notional = q * mark
        return PositionView(
            account_id, environment, instrument, q, avg,
            _decimal(row["realized_pnl"]), unrealized,
            _decimal(row["fees_total"]), _decimal(row["financing_total"]),
            abs(net_notional), net_notional, row["version"],
        )

    def list_positions(self, account_id: str, environment: str) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(positions).where(and_(
                positions.c.account_id == account_id,
                positions.c.environment == environment,
                positions.c.net_quantity != 0,
            ))).mappings().all()
        return [dict(row) for row in rows]


    def calculate_account_exposure(self, account_id: str, environment: str,
                                   mark_prices: dict[str, Decimal]) -> ExposureSummary:
        """Aggregate signed net and absolute gross notional using caller-supplied marks."""
        rows = self.list_positions(account_id, environment)
        gross = net = unrealized = Decimal("0")
        for row in rows:
            instrument = row["instrument"]
            if instrument not in mark_prices:
                raise ValueError(f"Missing mark price for open position: {instrument}")
            quantity = _decimal(row["net_quantity"])
            mark = _decimal(mark_prices[instrument])
            average = _decimal(row["average_entry_price"])
            signed_notional = quantity * mark
            gross += abs(signed_notional)
            net += signed_notional
            unrealized += quantity * (mark - average)
        return ExposureSummary(
            account_id, environment, gross, net, unrealized, len(rows)
        )

    def record_account_snapshot(self, account_id: str, environment: str,
                                currency: str, balance: Decimal, equity: Decimal,
                                available_funds: Decimal, margin_used: Decimal,
                                captured_at: datetime | None = None) -> str:
        snapshot_id, now = str(uuid4()), _now()
        with self.engine.begin() as conn:
            conn.execute(insert(account_snapshots).values(
                snapshot_id=snapshot_id, account_id=account_id,
                environment=environment, currency=currency,
                balance=_decimal(balance), equity=_decimal(equity),
                available_funds=_decimal(available_funds),
                margin_used=_decimal(margin_used),
                captured_at=captured_at or now, recorded_at=now,
            ))
        return snapshot_id

    def record_broker_positions(self, account_id: str, environment: str,
                                broker_positions: list[dict[str, Any]],
                                captured_at: datetime | None = None) -> None:
        now, captured, batch_id = _now(), captured_at or _now(), str(uuid4())
        with self.engine.begin() as conn:
            latest = conn.execute(select(func.max(
                broker_position_snapshot_batches.c.captured_at
            )).where(and_(
                broker_position_snapshot_batches.c.account_id == account_id,
                broker_position_snapshot_batches.c.environment == environment,
            ))).scalar_one()
            if latest is not None:
                latest_cmp = latest if latest.tzinfo else latest.replace(tzinfo=timezone.utc)
                captured_cmp = captured if captured.tzinfo else captured.replace(tzinfo=timezone.utc)
                if captured_cmp < latest_cmp:
                    raise ValueError("Stale broker position snapshot rejected.")
            conn.execute(insert(broker_position_snapshot_batches).values(
                batch_id=batch_id, account_id=account_id, environment=environment,
                captured_at=captured, recorded_at=now,
            ))
            for item in broker_positions:
                conn.execute(insert(broker_position_snapshots).values(
                    snapshot_id=str(uuid4()), batch_id=batch_id,
                    account_id=account_id, environment=environment,
                    instrument=item["instrument"],
                    net_quantity=_decimal(item["net_quantity"]),
                    average_entry_price=_decimal(item.get("average_entry_price", 0)),
                    captured_at=captured, recorded_at=now,
                ))
        return batch_id


class AccountExposureReconciler:
    """Compare a single broker snapshot with local position projections."""

    def __init__(self, repository: PositionLedgerRepository,
                 quantity_tolerance: Decimal = Decimal("0.00000001")):
        self.repository = repository
        self.quantity_tolerance = _decimal(quantity_tolerance)

    def reconcile(self, account_id: str, environment: str,
                  broker_positions: list[dict[str, Any]],
                  captured_at: datetime | None = None) -> ReconciliationResult:
        now, run_id = _now(), str(uuid4())
        self.repository.record_broker_positions(
            account_id, environment, broker_positions, captured_at
        )
        local = {
            row["instrument"]: _decimal(row["net_quantity"])
            for row in self.repository.list_positions(account_id, environment)
        }
        broker = {
            item["instrument"]: _decimal(item["net_quantity"])
            for item in broker_positions
        }
        discrepancies = []
        for instrument in sorted(set(local) | set(broker)):
            local_q, broker_q = local.get(instrument, Decimal("0")), broker.get(instrument, Decimal("0"))
            if abs(local_q - broker_q) > self.quantity_tolerance:
                discrepancies.append((instrument, local_q, broker_q))
        with self.repository.engine.begin() as conn:
            conn.execute(insert(reconciliation_runs).values(
                run_id=run_id, account_id=account_id, environment=environment,
                status="MATCHED" if not discrepancies else "DRIFT",
                started_at=now, completed_at=_now(),
                discrepancy_count=len(discrepancies),
            ))
            for instrument, local_q, broker_q in discrepancies:
                conn.execute(insert(reconciliation_discrepancies).values(
                    discrepancy_id=str(uuid4()), run_id=run_id,
                    account_id=account_id, environment=environment,
                    instrument=instrument,
                    discrepancy_type=("BROKER_ONLY" if local_q == 0 else
                                       "LOCAL_ONLY" if broker_q == 0 else "QUANTITY_MISMATCH"),
                    local_quantity=local_q, broker_quantity=broker_q,
                    status="OPEN", created_at=now,
                ))
        return ReconciliationResult(
            run_id, "MATCHED" if not discrepancies else "DRIFT", len(discrepancies)
        )


class PositionManager:
    """Produces a management posture; never submits, amends or closes broker orders."""

    def assess(self, reconciliation: ReconciliationResult | None,
               broker_connected: bool, entry_authorized: bool) -> ManagementState:
        if not broker_connected or reconciliation is None:
            return ManagementState.DEGRADED
        if reconciliation.status != "MATCHED":
            return ManagementState.EXIT_ONLY
        if not entry_authorized:
            # Entry authorization expiry blocks entries, not management.
            return ManagementState.ACTIVE
        return ManagementState.ACTIVE

"""Broker-authoritative fill, order-terminal and position reconciliation.

The adapter must authenticate broker transport and normalize broker-native
statuses/identifiers into this contract. Missing or stale truth never releases
risk reservations.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from typing import Protocol

from airbase.position_ledger import (
    AccountExposureReconciler, FillInput, PositionLedgerRepository,
)
from airbase.reservation_settlement import FillBackedReservationSettlement


@dataclass(frozen=True)
class BrokerAccountTruth:
    account_id: str
    environment: str
    captured_at: datetime
    orders: list[dict]
    fills: list[dict]
    positions: list[dict]
    currency: str
    balance: Decimal
    equity: Decimal
    available_funds: Decimal
    margin_used: Decimal
    orders_complete: bool = False
    fills_complete: bool = False
    positions_complete: bool = False


class BrokerTruthAdapter(Protocol):
    def fetch_account_truth(self, account_id: str, environment: str) -> BrokerAccountTruth:
        """Return an authenticated, internally consistent broker snapshot."""
        ...


@dataclass(frozen=True)
class BrokerTruthReport:
    fill_events_seen: int
    fills_inserted: int
    terminal_orders: int
    reservations_consumed: int
    reservations_released: int
    position_status: str
    discrepancy_count: int
    orders_updated: int = 0


class BrokerTruthReconciler:
    TERMINAL_STATES = {"FILLED", "CANCELLED", "REJECTED", "EXPIRED", "CLOSED"}

    def __init__(self, broker: BrokerTruthAdapter, ledger: PositionLedgerRepository,
                 settlement: FillBackedReservationSettlement,
                 exposure_reconciler: AccountExposureReconciler,
                 max_snapshot_age_seconds: float = 30.0, order_repository=None):
        if max_snapshot_age_seconds <= 0:
            raise ValueError("Snapshot freshness limit must be positive.")
        self.broker = broker
        self.ledger = ledger
        self.settlement = settlement
        self.exposure_reconciler = exposure_reconciler
        self.max_snapshot_age_seconds = max_snapshot_age_seconds
        self.order_repository = order_repository

    def reconcile_account(self, account_id: str, environment: str) -> BrokerTruthReport:
        truth = self.broker.fetch_account_truth(account_id, environment)
        if truth.account_id != account_id or truth.environment != environment:
            raise ValueError("Broker snapshot account/environment scope mismatch.")
        if truth.captured_at.tzinfo is None:
            raise ValueError("Broker snapshot timestamp must be timezone-aware.")
        age = (datetime.now(timezone.utc) - truth.captured_at.astimezone(timezone.utc)).total_seconds()
        if age < 0:
            raise ValueError("Broker snapshot timestamp is in the future.")
        if age > self.max_snapshot_age_seconds:
            raise ValueError("Broker snapshot is stale; reservations remain held.")
        if not (truth.orders_complete and truth.fills_complete and truth.positions_complete):
            raise ValueError("Broker truth snapshot is incomplete; settlement is forbidden.")

        # Validate the entire broker snapshot before mutating any local ledger.
        order_ids = set()
        for order in truth.orders:
            if order.get("account_id") != account_id or order.get("environment") != environment:
                raise ValueError("Broker order scope mismatch.")
            client_id = order.get("client_order_id")
            if not client_id or client_id in order_ids or not order.get("status"):
                raise ValueError("Broker order identity/status is missing or duplicated.")
            order_ids.add(client_id)
        seen_fills = set()
        for item in truth.fills:
            if item.get("account_id") != account_id or item.get("environment") != environment:
                raise ValueError("Broker fill scope mismatch.")
            required = ("instrument", "broker_fill_id", "order_id", "direction",
                        "quantity", "price", "account_notional")
            if any(item.get(key) is None for key in required):
                raise ValueError("Broker fill is missing required authoritative fields.")
            if item["order_id"] not in order_ids:
                raise ValueError("Broker fill references an order absent from complete order snapshot.")
            if item["broker_fill_id"] in seen_fills:
                raise ValueError("Duplicate broker fill reference in one snapshot.")
            seen_fills.add(item["broker_fill_id"])
            if Decimal(str(item["quantity"])) <= 0 or Decimal(str(item["price"])) <= 0:
                raise ValueError("Broker fill quantity and price must be positive.")
            if Decimal(str(item["account_notional"])) <= 0:
                raise ValueError("Broker account-currency fill notional must be positive.")
            if item["direction"] not in ("BUY", "SELL"):
                raise ValueError("Broker fill direction is not normalized.")
        position_instruments = set()
        for order in truth.orders:
            if str(order["status"]).upper() in ("FILLED", "CLOSED"):
                if not any(fill["order_id"] == order["client_order_id"]
                           for fill in truth.fills):
                    raise ValueError("Terminal filled broker order has no fill in complete fill snapshot.")
        for item in truth.positions:
            if not item.get("instrument") or item.get("net_quantity") is None:
                raise ValueError("Broker position snapshot is missing instrument/quantity.")
            if item["instrument"] in position_instruments:
                raise ValueError("Duplicate instrument in broker net-position snapshot.")
            position_instruments.add(item["instrument"])
            Decimal(str(item["net_quantity"]))
            if item.get("average_entry_price") is not None:
                Decimal(str(item["average_entry_price"]))
        if not truth.currency or any(value is None for value in (
            truth.balance, truth.equity, truth.available_funds, truth.margin_used
        )):
            raise ValueError("Broker account snapshot is incomplete.")
        for value in (truth.balance, truth.equity, truth.available_funds, truth.margin_used):
            Decimal(str(value))

        inserted = 0
        fill_order_ids: set[str] = set()
        for item in truth.fills:
            if item.get("account_id") != account_id or item.get("environment") != environment:
                raise ValueError("Broker fill scope mismatch.")
            order_id = item.get("order_id")
            if not order_id:
                raise ValueError("Broker fill is missing its client OMS order identity.")
            fill_order_ids.add(order_id)
            fill = FillInput(
                account_id=account_id, environment=environment,
                instrument=item["instrument"], broker_fill_id=item["broker_fill_id"],
                direction=item["direction"], quantity=Decimal(str(item["quantity"])),
                price=Decimal(str(item["price"])),
                commission=Decimal(str(item.get("commission", "0"))),
                currency=item.get("currency", truth.currency),
                executed_at=item.get("executed_at") or truth.captured_at,
                order_id=order_id,
                account_notional=Decimal(str(item["account_notional"])),
            )
            if self.ledger.record_fill(fill):
                inserted += 1
            # This call is intentionally replayed even when the fill ledger
            # reports a duplicate; it closes the cross-store crash window.
            self.settlement.record_fill(
                account_id, environment, order_id, fill.broker_fill_id,
                fill.account_notional,
            )

        self.ledger.record_account_snapshot(
            account_id, environment, truth.currency, truth.balance, truth.equity,
            truth.available_funds, truth.margin_used, truth.captured_at,
        )
        position_result = self.exposure_reconciler.reconcile(
            account_id, environment, truth.positions, truth.captured_at
        )

        terminal_orders = released = consumed = orders_updated = 0
        for order in truth.orders:
            if order.get("account_id") != account_id or order.get("environment") != environment:
                raise ValueError("Broker order scope mismatch.")
            if str(order.get("status", "")).upper() not in self.TERMINAL_STATES:
                continue
            order_id = order.get("client_order_id")
            if not order_id:
                raise ValueError("Broker order is missing its client OMS order identity.")
            terminal_orders += 1
            if self.order_repository is not None:
                local_order = self.order_repository.get_order(order_id)
                if local_order is not None:
                    broker_status = str(order["status"]).upper()
                    if local_order.get("order_kind") == "PROTECTIVE_EXIT":
                        status_map = {
                            "FILLED": "PROTECTIVE_EXIT_FILLED",
                            "CLOSED": "PROTECTIVE_EXIT_FILLED",
                            "CANCELLED": "PROTECTIVE_EXIT_CANCELLED",
                            "REJECTED": "PROTECTIVE_EXIT_REJECTED",
                            "EXPIRED": "PROTECTIVE_EXIT_EXPIRED",
                        }
                    else:
                        status_map = {
                            "FILLED": "BROKER_FILLED",
                            "CLOSED": "BROKER_FILLED",
                            "CANCELLED": "BROKER_CANCELLED",
                            "REJECTED": "BROKER_REJECTED",
                            "EXPIRED": "BROKER_EXPIRED",
                        }
                    mapped = status_map.get(broker_status)
                    if mapped:
                        self.order_repository.update_status(
                            order_id, mapped, order.get("broker_order_id"))
                        orders_updated += 1
            has_fill = order_id in fill_order_ids
            if has_fill:
                self.settlement.mark_order_terminal(order_id)
                if position_result.status == "MATCHED":
                    if self.settlement.confirm_position_reconciled(order_id, position_result.run_id):
                        consumed += 1
            else:
                if self.settlement.release_confirmed_unfilled(order_id):
                    released += 1

        return BrokerTruthReport(
            fill_events_seen=len(truth.fills), fills_inserted=inserted,
            terminal_orders=terminal_orders, reservations_consumed=consumed,
            reservations_released=released, position_status=position_result.status,
            discrepancy_count=position_result.discrepancy_count,
            orders_updated=orders_updated,
        )

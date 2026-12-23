"""Controlled DEMO confirmation-to-OMS lifecycle bridge.

This bridge consumes only explicit confirmation facts. It never retries mutations,
does not infer fills from an accepted order, and leaves incomplete broker facts
unresolved for operator reconciliation.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from airbase.capital_demo_execution import CapitalDemoExecutionAdapter
from airbase.database import OrderRepository


@dataclass(frozen=True)
class LifecycleReconciliationResult:
    outcome: str
    order_id: str
    broker_deal_id: str | None = None
    reason: str | None = None


class CapitalDemoLifecycleReconciler:
    """Map a confirmed DEMO submission into the versioned OMS aggregate."""

    def __init__(self, repository: OrderRepository,
                 adapter: CapitalDemoExecutionAdapter):
        self.repository = repository
        self.adapter = adapter

    def reconcile_submission(self, order_id: str, deal_reference: str, *,
                             account_id: str, environment: str
                             ) -> LifecycleReconciliationResult:
        order = self.repository.get_order(str(order_id))
        if order is None:
            return LifecycleReconciliationResult(
                "UNRESOLVED", str(order_id), reason="AIRBASE_ORDER_NOT_FOUND")
        if (order["account_id"] != account_id
                or order["environment"] != environment
                or environment != "DEMO"):
            return LifecycleReconciliationResult(
                "UNRESOLVED", str(order_id), reason="ORDER_SCOPE_MISMATCH")

        confirmation = self.adapter.confirm_submission(deal_reference)
        if confirmation.deal_reference != deal_reference:
            return LifecycleReconciliationResult(
                "UNRESOLVED", str(order_id), reason="DEAL_REFERENCE_MISMATCH")

        status = confirmation.status.upper()
        deal_status = confirmation.deal_status.upper()
        if status == "REJECTED" or deal_status == "REJECTED":
            changed = self.repository.apply_broker_order_transition(
                str(order_id), "REJECTED_BROKER", "CAPITAL_DEMO_ORDER_REJECTED",
                payload={"deal_reference": deal_reference,
                         "broker_status": status, "broker_deal_status": deal_status},
            )
            return LifecycleReconciliationResult(
                "REJECTED" if changed else "UNCHANGED", str(order_id))

        if status != "OPEN" or deal_status != "ACCEPTED":
            return LifecycleReconciliationResult(
                "UNRESOLVED", str(order_id),
                reason="BROKER_CONFIRMATION_NOT_TERMINAL_ACCEPTED")
        if not isinstance(confirmation.deal_id, str) or not confirmation.deal_id:
            return LifecycleReconciliationResult(
                "UNRESOLVED", str(order_id), reason="BROKER_DEAL_ID_MISSING")

        affected = confirmation.raw.get("affectedDeals")
        if isinstance(affected, list) and len(affected) > 1:
            return LifecycleReconciliationResult(
                "UNRESOLVED", str(order_id), reason="MULTIPLE_AFFECTED_DEALS")

        changed = self.repository.apply_broker_order_transition(
            str(order_id), "ACCEPTED", "CAPITAL_DEMO_ORDER_ACCEPTED",
            broker_order_id=confirmation.deal_id,
            payload={"deal_reference": deal_reference,
                     "broker_status": status, "broker_deal_status": deal_status,
                     "affected_deal_count": len(affected) if isinstance(affected, list) else None},
        )
        return LifecycleReconciliationResult(
            "ACCEPTED" if changed else "UNCHANGED", str(order_id),
            broker_deal_id=confirmation.deal_id)

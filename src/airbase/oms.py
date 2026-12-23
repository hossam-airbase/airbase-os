"""Risk-gated order intent acceptance; dispatch is performed by OutboxWorker."""
from dataclasses import dataclass, replace
from decimal import Decimal
from uuid import UUID
from airbase.database import IdempotencyConflict, canonical_payload, payload_digest
from airbase.domain import OrderStatus, TradeIntent
from airbase.risk import RiskContext, RiskGate
from airbase.safety import DurableRiskStore, ReservationLimitExceeded
from airbase.order_lifecycle import OrderLifecycleJournal

@dataclass(frozen=True)
class OrderResult:
    order_id: UUID
    idempotency_key: UUID
    status: OrderStatus
    broker_order_id: str | None

class OrderManagementSystem:
    def __init__(self, repository, risk_gate: RiskGate, get_state,
                 get_risk_context=None, safety_store: DurableRiskStore | None=None,
                 reservation_ttl_seconds: int=300, lifecycle_journal=None):
        self.repository=repository
        self.risk_gate=risk_gate
        self.get_state=get_state
        self.get_risk_context=get_risk_context
        self.safety_store=safety_store
        self.reservation_ttl_seconds=reservation_ttl_seconds
        self.lifecycle_journal = lifecycle_journal or OrderLifecycleJournal(repository.engine)

    def submit(self, intent: TradeIntent) -> OrderResult:
        existing=self.repository.get_by_key(intent.account_id,intent.environment.value,
                                             str(intent.idempotency_key))
        if existing is not None:
            if existing["payload_hash"]!=payload_digest(canonical_payload(intent)):
                raise IdempotencyConflict("Idempotency key reused with a different order payload.")
            self.lifecycle_journal.ensure_initialized(existing)
            return self._to_result(existing)
        context=self.get_risk_context() if self.get_risk_context else None
        if self.safety_store is not None:
            try:
                active=self.safety_store.kill_switch_active(intent.account_id,intent.environment.value)
            except Exception as exc:
                raise PermissionError("DURABLE_KILL_SWITCH_STATE_UNAVAILABLE") from exc
            context=replace(context,kill_switch_active=active) if context else RiskContext(
                kill_switch_active=active)
        decision=self.risk_gate.evaluate_decision(
            intent,self.get_state(),live_entry_authorized=False,context=context)
        if not decision.approved:
            raise PermissionError(decision.reason)
        reservation_id=None
        policy=self.risk_gate.policy
        if self.safety_store is not None and policy.max_account_exposure_fraction is not None:
            if context is None or context.account_equity is None or context.account_exposure is None:
                raise PermissionError("RISK_CONTEXT_ACCOUNT_EXPOSURE_MISSING")
            notional=context.estimated_order_notional
            if notional is None:
                raise PermissionError("RISK_CONTEXT_ORDER_NOTIONAL_MISSING")
            headroom=max(Decimal("0"),context.account_equity*
                policy.max_account_exposure_fraction-context.account_exposure)
            try:
                reservation_id=self.safety_store.reserve_exposure(
                    intent.account_id,intent.environment.value,intent.instrument,
                    str(intent.idempotency_key),Decimal(notional),headroom,
                    self.reservation_ttl_seconds)
            except ReservationLimitExceeded as exc:
                raise PermissionError("ATOMIC_EXPOSURE_RESERVATION_LIMIT") from exc
        row = None
        try:
            row,_created=self.repository.create_or_get(intent,OrderStatus.SUBMISSION_PENDING.value)
            self.lifecycle_journal.ensure_initialized(row)
            if reservation_id is not None:
                self.safety_store.associate_order(reservation_id, row["order_id"])
        except Exception:
            # Once the order/outbox commit exists, retain its exposure hold. Recovery must
            # reconcile the persisted order before any reservation can be released.
            if reservation_id is not None and row is None:
                self.safety_store.release_reservation(reservation_id)
            raise
        return self._to_result(row)

    @staticmethod
    def _to_result(row):
        return OrderResult(UUID(row["order_id"]),UUID(row["idempotency_key"]),
                           OrderStatus(row["status"]),row["broker_order_id"])

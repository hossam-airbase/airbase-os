"""Risk-gated order intent acceptance; dispatch is performed by OutboxWorker."""
from dataclasses import dataclass
from uuid import UUID

from airbase.database import IdempotencyConflict, canonical_payload, payload_digest
from airbase.domain import OrderStatus, TradeIntent
from airbase.risk import RiskGate


@dataclass(frozen=True)
class OrderResult:
    order_id: UUID
    idempotency_key: UUID
    status: OrderStatus
    broker_order_id: str | None


class OrderManagementSystem:
    def __init__(self, repository, risk_gate: RiskGate, get_state) -> None:
        self.repository = repository
        self.risk_gate = risk_gate
        self.get_state = get_state

    def submit(self, intent: TradeIntent) -> OrderResult:
        existing = self.repository.get_by_key(
            intent.account_id, intent.environment.value, str(intent.idempotency_key)
        )
        if existing is not None:
            if existing["payload_hash"] != payload_digest(canonical_payload(intent)):
                raise IdempotencyConflict(
                    "Idempotency key was already used with a different order payload."
                )
            return self._to_result(existing)

        approved, reason = self.risk_gate.evaluate(
            intent, self.get_state(), live_entry_authorized=False
        )
        if not approved:
            raise PermissionError(reason)

        row, _created = self.repository.create_or_get(
            intent, OrderStatus.SUBMISSION_PENDING.value
        )
        return self._to_result(row)

    @staticmethod
    def _to_result(row: dict) -> OrderResult:
        return OrderResult(
            UUID(row["order_id"]), UUID(row["idempotency_key"]),
            OrderStatus(row["status"]), row["broker_order_id"]
        )

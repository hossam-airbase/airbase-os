"""Order management: risk gate -> durable intent/outbox -> simulated broker."""
from dataclasses import dataclass
from uuid import UUID

from airbase.broker import SimulatedBroker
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
    def __init__(self, repository, broker: SimulatedBroker, risk_gate: RiskGate, get_state) -> None:
        self.repository = repository
        self.broker = broker
        self.risk_gate = risk_gate
        self.get_state = get_state

    def submit(self, intent: TradeIntent) -> OrderResult:
        # Existing idempotent requests return their original result even if the
        # platform has since entered MANAGE_ONLY/OFFLINE. Payload drift is rejected.
        existing = self.repository.get_by_key(
            intent.account_id, intent.environment.value, str(intent.idempotency_key)
        )
        if existing is not None:
            if existing["payload_hash"] != payload_digest(canonical_payload(intent)):
                raise IdempotencyConflict(
                    "Idempotency key was already used with a different order payload."
                )
            return self._to_result(existing)

        # Risk check precedes durable acceptance. LIVE is rejected independently
        # of platform state or caller-supplied authorization.
        approved, reason = self.risk_gate.evaluate(
            intent, self.get_state(), live_entry_authorized=False
        )
        if not approved:
            raise PermissionError(reason)

        row, created = self.repository.create_or_get(
            intent, OrderStatus.SUBMISSION_PENDING.value
        )
        if not created:
            return self._to_result(row)

        try:
            ack = self.broker.submit(intent, client_order_id=row["order_id"])
        except Exception:
            # The broker may have accepted before the transport failed. Never
            # blindly retry: leave durable state for reconciliation.
            self.repository.update_status(
                row["order_id"], OrderStatus.SUBMISSION_UNKNOWN.value
            )
            return self._to_result(self.repository.get_order(row["order_id"]))

        status = OrderStatus.ACCEPTED if ack.accepted else OrderStatus.SUBMISSION_UNKNOWN
        self.repository.update_status(row["order_id"], status.value, ack.broker_order_id)
        self.repository.mark_outbox_published(row["order_id"])
        return self._to_result(self.repository.get_order(row["order_id"]))

    def reconcile(self) -> list[OrderResult]:
        """Resolve pending/unknown rows by broker client-order reference only."""
        results = []
        for row in self.repository.unresolved_orders():
            ack = self.broker.find_by_client_order_id(row["order_id"])
            if ack is None:
                # Absence is not proof of non-submission; do not create a new order.
                continue
            status = OrderStatus.ACCEPTED if ack.accepted else OrderStatus.SUBMISSION_UNKNOWN
            self.repository.update_status(row["order_id"], status.value, ack.broker_order_id)
            self.repository.mark_outbox_published(row["order_id"])
            results.append(self._to_result(
                self.repository.get_order(row["order_id"])
            ))
        return results

    @staticmethod
    def _to_result(row: dict) -> OrderResult:
        return OrderResult(
            UUID(row["order_id"]), UUID(row["idempotency_key"]),
            OrderStatus(row["status"]), row["broker_order_id"]
        )

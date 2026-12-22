from dataclasses import dataclass
from uuid import UUID, uuid4

from airbase.broker import SimulatedBroker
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
        key = str(intent.idempotency_key)
        existing = self.repository.get_by_key(key)
        if existing:
            return self._to_result(existing)

        approved, reason = self.risk_gate.evaluate(
            intent, self.get_state(), live_entry_authorized=False
        )
        if not approved:
            raise PermissionError(reason)

        order_id = uuid4()
        # Persist the intent before crossing the broker boundary.
        self.repository.insert_pending({
            "order_id": str(order_id), "idempotency_key": key,
            "account_id": intent.account_id, "environment": intent.environment.value,
            "instrument": intent.instrument, "direction": intent.direction.value,
            "quantity": str(intent.quantity), "status": OrderStatus.SUBMISSION_PENDING.value,
        })
        try:
            ack = self.broker.submit(intent)
        except Exception:
            self.repository.update(str(order_id), OrderStatus.SUBMISSION_UNKNOWN.value, None)
            raise

        status = OrderStatus.ACCEPTED if ack.accepted else OrderStatus.SUBMISSION_UNKNOWN
        self.repository.update(str(order_id), status.value, ack.broker_order_id)
        return OrderResult(order_id, intent.idempotency_key, status, ack.broker_order_id)

    @staticmethod
    def _to_result(row: dict) -> OrderResult:
        from uuid import UUID
        return OrderResult(
            UUID(row["order_id"]), UUID(row["idempotency_key"]),
            OrderStatus(row["status"]), row["broker_order_id"]
        )

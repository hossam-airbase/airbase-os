"""In-process simulated broker. It has no real-broker network capability."""
from dataclasses import dataclass
from uuid import uuid4

from airbase.domain import TradeIntent

@dataclass(frozen=True)
class BrokerAcknowledgement:
    broker_order_id: str
    accepted: bool

class SimulatedBroker:
    """Deterministic simulator with client-order lookup for safe reconciliation."""

    def __init__(self) -> None:
        self.submission_count = 0
        self._by_client_id: dict[str, BrokerAcknowledgement] = {}

    def submit(self, intent: TradeIntent, client_order_id: str) -> BrokerAcknowledgement:
        # Simulated idempotency models a broker-supported client reference.
        if client_order_id in self._by_client_id:
            return self._by_client_id[client_order_id]
        self.submission_count += 1
        ack = BrokerAcknowledgement(f"SIM-{uuid4()}", True)
        self._by_client_id[client_order_id] = ack
        return ack

    def find_by_client_order_id(self, client_order_id: str) -> BrokerAcknowledgement | None:
        return self._by_client_id.get(client_order_id)

    def list_orders(self) -> dict[str, BrokerAcknowledgement]:
        return dict(self._by_client_id)

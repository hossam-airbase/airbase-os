from dataclasses import dataclass
from uuid import uuid4

from airbase.domain import TradeIntent


@dataclass(frozen=True)
class BrokerAcknowledgement:
    broker_order_id: str
    accepted: bool


class SimulatedBroker:
    """Local deterministic broker; it has no network or real-broker capability."""

    def __init__(self) -> None:
        self.submission_count = 0
        self._by_key: dict[str, BrokerAcknowledgement] = {}

    def submit(self, intent: TradeIntent) -> BrokerAcknowledgement:
        key = str(intent.idempotency_key)
        if key in self._by_key:
            return self._by_key[key]
        self.submission_count += 1
        ack = BrokerAcknowledgement(f"SIM-{uuid4()}", True)
        self._by_key[key] = ack
        return ack

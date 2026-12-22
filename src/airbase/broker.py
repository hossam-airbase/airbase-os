"""Durable simulated broker; deliberately has no real-broker transport."""
from dataclasses import dataclass
from decimal import Decimal
from uuid import uuid4
from datetime import datetime, timezone

from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from airbase.database import simulated_broker_orders


@dataclass(frozen=True)
class BrokerAcknowledgement:
    broker_order_id: str
    accepted: bool


class SimulatedBroker:
    """Persistent simulator keyed by stable client order ID.

    A broker acknowledgement is committed before it is returned. Replaying a
    client ID after process restart returns the same simulated broker order.
    """

    def __init__(self, repository) -> None:
        self.repository = repository
        self.engine = repository.engine

    def submit_event(self, event: dict) -> BrokerAcknowledgement:
        client_id = str(event["client_order_id"])
        existing = self.find_by_client_order_id(client_id)
        if existing:
            return existing
        broker_id = f"SIM-{uuid4()}"
        row = {
            "broker_order_id": broker_id,
            "client_order_id": client_id,
            "account_id": event["account_id"],
            "environment": event["environment"],
            "instrument": event["instrument"],
            "direction": event["direction"],
            "quantity": event["quantity"],
            "accepted": 1,
            "created_at": datetime.now(timezone.utc),
        }
        try:
            with self.engine.begin() as conn:
                conn.execute(insert(simulated_broker_orders).values(**row))
            return BrokerAcknowledgement(broker_id, True)
        except IntegrityError:
            # Another worker/process won the unique client reference race.
            found = self.find_by_client_order_id(client_id)
            if found is None:
                raise
            return found

    def submit_reduce_only_exit(self, event: dict) -> BrokerAcknowledgement:
        """Simulator contract for exits; reject any order that can add/reverse exposure."""
        if event.get("reduce_only") is not True:
            raise PermissionError("SIMULATOR_EXIT_REQUIRES_REDUCE_ONLY")
        net = Decimal(str(event["position_quantity"]))
        quantity = Decimal(str(event["quantity"]))
        expected = "SELL" if net > 0 else "BUY" if net < 0 else None
        if expected is None or event["direction"] != expected or quantity <= 0 or quantity > abs(net):
            raise PermissionError("SIMULATOR_EXIT_WOULD_INCREASE_OR_REVERSE_EXPOSURE")
        return self.submit_event(event)

    def find_by_client_order_id(self, client_order_id: str) -> BrokerAcknowledgement | None:
        with self.engine.connect() as conn:
            row = conn.execute(select(simulated_broker_orders).where(
                simulated_broker_orders.c.client_order_id == client_order_id
            )).mappings().first()
        if row is None:
            return None
        return BrokerAcknowledgement(row["broker_order_id"], bool(row["accepted"]))

    def list_orders(self) -> dict[str, BrokerAcknowledgement]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(simulated_broker_orders)).mappings().all()
        return {
            row["client_order_id"]: BrokerAcknowledgement(
                row["broker_order_id"], bool(row["accepted"])
            ) for row in rows
        }

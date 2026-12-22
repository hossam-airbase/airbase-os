from decimal import Decimal
from uuid import uuid4

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, TradeIntent
from airbase.lifecycle import LifecycleManager
from airbase.oms import OrderManagementSystem
from airbase.risk import RiskGate, RiskPolicy


def main() -> None:
    lifecycle = LifecycleManager()
    print("Lifecycle:", lifecycle.start().value)
    repository = OrderRepository("./airbase-dev.db")
    broker = SimulatedBroker()
    risk = RiskGate(RiskPolicy(max_order_quantity=Decimal("1")))
    oms = OrderManagementSystem(repository, broker, risk, lambda: lifecycle.state)

    intent = TradeIntent(
        account_id="SIM-DEMO-ACCOUNT", environment=Environment.DEMO,
        instrument="EURUSD", direction=Direction.BUY, quantity=Decimal("0.1"),
        idempotency_key=uuid4(),
    )
    lifecycle.enable_simulated_trading()
    first = oms.submit(intent)
    second = oms.submit(intent)
    print("Order:", first)
    print("Duplicate idempotency key returns same order:", first.order_id == second.order_id)
    print("Simulated broker submissions:", broker.submission_count)
    print("Lifecycle:", lifecycle.stop().value)
    repository.close()


if __name__ == "__main__":
    main()

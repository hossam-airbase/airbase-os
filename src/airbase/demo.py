"""Local development demonstration; simulated execution only."""
from decimal import Decimal
from uuid import uuid4

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, TradeIntent
from airbase.lifecycle import LifecycleManager
from airbase.oms import OrderManagementSystem
from airbase.outbox import OutboxWorker
from airbase.risk import RiskGate, RiskPolicy


def main() -> None:
    lifecycle = LifecycleManager()
    print("Lifecycle:", lifecycle.start().value)
    repository = OrderRepository("./airbase-dev.db")
    broker = SimulatedBroker(repository)
    risk = RiskGate(RiskPolicy(max_order_quantity=Decimal("1")))
    oms = OrderManagementSystem(repository, risk, lambda: lifecycle.state)
    worker = OutboxWorker(repository, broker)

    intent = TradeIntent(
        account_id="SIM-DEMO-ACCOUNT", environment=Environment.DEMO,
        instrument="EURUSD", direction=Direction.BUY, quantity=Decimal("0.1"),
        idempotency_key=uuid4(),
    )
    lifecycle.enable_simulated_trading()
    first = oms.submit(intent)
    second = oms.submit(intent)
    print("Accepted local intent:", first)
    print("Duplicate idempotency key returns same order:", first.order_id == second.order_id)
    print("Outbox dispatch:", worker.run_once())
    print("Durable simulated broker orders:", len(broker.list_orders()))
    print("Reconciliation:", __import__("airbase.reconciliation", fromlist=["BrokerReconciler"]).BrokerReconciler(
        repository, broker
    ).run_once())
    print("Lifecycle:", lifecycle.stop().value)
    repository.close()


if __name__ == "__main__":
    main()

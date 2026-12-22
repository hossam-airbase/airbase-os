import unittest
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import create_engine

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, TradeIntent, OrderStatus
from airbase.outbox import OutboxWorker


class OutboxSafetyTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite+pysqlite:///:memory:", future=True)
        self.repository = OrderRepository(engine=self.engine)
        self.broker = SimulatedBroker(self.repository)

    def tearDown(self):
        self.repository.close()

    def test_live_entry_cannot_dispatch_without_durable_safety_store(self):
        intent = TradeIntent(
            account_id="live-account", environment=Environment.LIVE,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.01"), idempotency_key=uuid4(),
        )
        self.repository.create_or_get(intent, OrderStatus.SUBMISSION_PENDING.value)
        report = OutboxWorker(self.repository, self.broker).run_once()
        self.assertEqual(report.acknowledged, 0)
        self.assertEqual(report.retried, 1)
        self.assertEqual(self.broker.list_orders(), {})


if __name__ == "__main__":
    unittest.main()

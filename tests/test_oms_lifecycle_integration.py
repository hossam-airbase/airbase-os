import tempfile
import unittest
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, PlatformState, TradeIntent
from airbase.oms import OrderManagementSystem
from airbase.order_lifecycle import OrderLifecycleJournal
from airbase.outbox import OutboxWorker
from airbase.risk import RiskGate, RiskPolicy

class OMSLifecycleIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.repository = OrderRepository(
            f"sqlite+pysqlite:///{Path(self.tmp.name) / 'oms.db'}"
        )
        self.journal = OrderLifecycleJournal(self.repository.engine)
        self.broker = SimulatedBroker(self.repository)
        self.oms = OrderManagementSystem(
            self.repository, RiskGate(RiskPolicy(max_order_quantity=Decimal("1"))),
            lambda: PlatformState.TRADING, lifecycle_journal=self.journal,
        )
        self.intent = TradeIntent(
            account_id="OMS-JOURNAL-TEST", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.1"), idempotency_key=uuid4(),
        )

    def tearDown(self):
        self.repository.close()
        self.tmp.cleanup()

    def test_intent_and_simulator_acknowledgement_are_journaled(self):
        result = self.oms.submit(self.intent)
        events = self.journal.events(str(result.order_id))
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]["to_status"], "SUBMISSION_PENDING")
        report = OutboxWorker(self.repository, self.broker).run_once()
        self.assertEqual(report.acknowledged, 1)
        events = self.journal.events(str(result.order_id))
        self.assertEqual([event["aggregate_version"] for event in events], [1, 2])
        self.assertEqual(events[-1]["from_status"], "SUBMISSION_PENDING")
        self.assertEqual(events[-1]["to_status"], "ACCEPTED")
        self.assertEqual(events[-1]["source"], "DISPATCH")

if __name__ == "__main__":
    unittest.main()

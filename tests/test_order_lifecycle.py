import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from uuid import uuid4
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, TradeIntent
from airbase.order_lifecycle import IllegalOrderTransition, OrderLifecycleJournal, OrderVersionConflict

class OrderLifecycleJournalTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.repository = OrderRepository(f"sqlite+pysqlite:///{Path(self.tmp.name) / 'orders.db'}")
        self.journal = OrderLifecycleJournal(self.repository.engine)
        intent = TradeIntent(account_id="LIFECYCLE-TEST", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY, quantity=Decimal("0.1"), idempotency_key=uuid4())
        self.order, _ = self.repository.create_or_get(intent, "SUBMISSION_PENDING")
        self.journal.ensure_initialized(self.order)
    def tearDown(self):
        self.repository.close()
        self.tmp.cleanup()
    def test_initial_event_and_monotonic_version(self):
        events = self.journal.events(self.order["order_id"])
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]["aggregate_version"], 1)
        self.assertEqual(self.journal.transition(self.order["order_id"], 1, "ACCEPTED", "BROKER_ACK",
            source="SIMULATOR", payload={"broker_order_id": "sim-1"}), 2)
        self.assertEqual(self.journal.events(self.order["order_id"])[-1]["from_status"], "SUBMISSION_PENDING")
    def test_illegal_transition_rejected_without_mutation(self):
        with self.assertRaises(IllegalOrderTransition):
            self.journal.transition(self.order["order_id"], 1, "FILLED", "FILL", source="SIMULATOR")
        self.assertEqual(len(self.journal.events(self.order["order_id"])), 1)
    def test_stale_aggregate_version_rejected(self):
        self.journal.transition(self.order["order_id"], 1, "ACCEPTED", "ACK", source="SIMULATOR")
        with self.assertRaises(OrderVersionConflict):
            self.journal.transition(self.order["order_id"], 1, "SUBMISSION_UNKNOWN", "TIMEOUT", source="DISPATCHER")
    def test_duplicate_initialization_is_idempotent(self):
        self.journal.ensure_initialized(self.order)
        self.assertEqual(len(self.journal.events(self.order["order_id"])), 1)
    def test_recovery_appends_missing_legacy_status_transition(self):
        self.repository.update_status(self.order["order_id"], "ACCEPTED", "sim-2")
        self.assertEqual(self.journal.reconcile_all(), 1)
        events = self.journal.events(self.order["order_id"])
        self.assertEqual([e["aggregate_version"] for e in events], [1, 2])
        self.assertEqual(events[-1]["to_status"], "ACCEPTED")
        self.assertEqual(events[-1]["source"], "RECOVERY")
    def test_terminal_order_cannot_reopen(self):
        self.journal.transition(self.order["order_id"], 1, "REJECTED_BROKER", "REJECTED", source="SIMULATOR")
        with self.assertRaises(IllegalOrderTransition):
            self.journal.transition(self.order["order_id"], 2, "ACCEPTED", "LATE_ACK", source="SIMULATOR")
    def test_concurrent_version_race_has_single_winner(self):
        def attempt(target):
            try: return self.journal.transition(self.order["order_id"], 1, target, "RACE", source="TEST")
            except (OrderVersionConflict, IllegalOrderTransition): return None
        with ThreadPoolExecutor(max_workers=2) as pool: outcomes = list(pool.map(attempt, ["ACCEPTED", "SUBMISSION_UNKNOWN"]))
        self.assertEqual(sum(v is not None for v in outcomes), 1)
        self.assertEqual(len(self.journal.events(self.order["order_id"])), 2)

if __name__ == "__main__": unittest.main()

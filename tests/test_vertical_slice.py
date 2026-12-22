import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from airbase.broker import SimulatedBroker
from airbase.database import IdempotencyConflict, OrderRepository
from airbase.domain import Direction, Environment, PlatformState, TradeIntent
from airbase.lifecycle import LifecycleManager
from airbase.oms import OrderManagementSystem
from airbase.risk import RiskGate, RiskPolicy


class VerticalSliceTests(unittest.TestCase):
    def setUp(self):
        self.lifecycle = LifecycleManager()
        self.temp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self.temp_dir.name) / "airbase-test.db"
        self.repository = OrderRepository(f"sqlite+pysqlite:///{db_path}")
        self.broker = SimulatedBroker()
        self.risk = RiskGate(RiskPolicy(max_order_quantity=Decimal("1")))
        self.oms = OrderManagementSystem(
            self.repository, self.broker, self.risk, lambda: self.lifecycle.state
        )

    def tearDown(self):
        self.repository.close()
        self.temp_dir.cleanup()

    def make_intent(self, **overrides):
        values = dict(
            account_id="SIM-ACCOUNT", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY, quantity=Decimal("0.1"),
            idempotency_key=uuid4(), market_data_fresh=True,
        )
        values.update(overrides)
        return TradeIntent(**values)

    def activate(self):
        self.lifecycle.start()
        self.lifecycle.enable_simulated_trading()

    def test_lifecycle_start_stop(self):
        self.assertEqual(self.lifecycle.start(), PlatformState.READY)
        self.assertEqual(self.lifecycle.stop(), PlatformState.OFFLINE)

    def test_risk_rejects_when_not_trading(self):
        self.lifecycle.start()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent())
        self.assertEqual(self.broker.submission_count, 0)

    def test_stale_market_data_rejected(self):
        self.activate()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(market_data_fresh=False))
        self.assertEqual(self.broker.submission_count, 0)

    def test_quantity_limit_rejected(self):
        self.activate()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(quantity=Decimal("2")))
        self.assertEqual(self.broker.submission_count, 0)

    def test_idempotency_replay(self):
        self.activate()
        intent = self.make_intent()
        first = self.oms.submit(intent)
        second = self.oms.submit(intent)
        self.assertEqual(first.order_id, second.order_id)
        self.assertEqual(self.broker.submission_count, 1)

    def test_idempotent_replay_survives_lifecycle_stop(self):
        self.activate()
        intent = self.make_intent()
        first = self.oms.submit(intent)
        self.lifecycle.stop()
        second = self.oms.submit(intent)
        self.assertEqual(first.order_id, second.order_id)

    def test_idempotency_key_payload_mismatch_rejected(self):
        self.activate()
        key = uuid4()
        self.oms.submit(self.make_intent(idempotency_key=key))
        with self.assertRaises(IdempotencyConflict):
            self.oms.submit(self.make_intent(
                idempotency_key=key, quantity=Decimal("0.2")
            ))
        self.assertEqual(self.broker.submission_count, 1)

    def test_live_disabled(self):
        self.activate()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(environment=Environment.LIVE))
        self.assertEqual(self.broker.submission_count, 0)

    def test_concurrent_duplicate_submission(self):
        self.activate()
        intent = self.make_intent()
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(lambda _: self.oms.submit(intent), range(8)))
        self.assertEqual(len({result.order_id for result in results}), 1)
        self.assertEqual(self.broker.submission_count, 1)

    def test_unknown_submission_reconciles_without_resubmit(self):
        self.activate()
        intent = self.make_intent()
        original_submit = self.broker.submit

        def accept_then_timeout(value, client_order_id):
            original_submit(value, client_order_id)
            raise TimeoutError("simulated lost acknowledgement")

        self.broker.submit = accept_then_timeout
        result = self.oms.submit(intent)
        self.assertEqual(result.status.value, "SUBMISSION_UNKNOWN")
        self.broker.submit = original_submit
        reconciled = self.oms.reconcile()
        self.assertEqual(len(reconciled), 1)
        self.assertEqual(reconciled[0].status.value, "ACCEPTED")
        self.assertEqual(self.broker.submission_count, 1)

    def test_outbox_is_committed_with_order(self):
        self.activate()
        intent = self.make_intent()
        row, created = self.repository.create_or_get(intent, "SUBMISSION_PENDING")
        events = self.repository.pending_outbox()
        self.assertTrue(created)
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]["aggregate_id"], row["order_id"])
        self.assertEqual(events[0]["event_type"], "OrderSubmissionRequested")


if __name__ == "__main__":
    unittest.main()

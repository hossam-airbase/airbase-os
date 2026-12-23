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
from airbase.outbox import OutboxWorker
from airbase.reconciliation import BrokerReconciler
from airbase.risk import RiskGate, RiskPolicy


class VerticalSliceTests(unittest.TestCase):
    def setUp(self):
        self.lifecycle = LifecycleManager()
        self.temp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self.temp_dir.name) / "airbase-test.db"
        self.db_url = f"sqlite+pysqlite:///{db_path}"
        self.repository = OrderRepository(self.db_url)
        self.broker = SimulatedBroker(self.repository)
        self.risk = RiskGate(RiskPolicy(max_order_quantity=Decimal("1")))
        self.oms = OrderManagementSystem(
            self.repository, self.risk, lambda: self.lifecycle.state
        )
        self.worker = OutboxWorker(self.repository, self.broker)
        self.reconciler = BrokerReconciler(self.repository, self.broker)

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
        self.assertEqual(len(self.broker.list_orders()), 0)

    def test_stale_market_data_rejected(self):
        self.activate()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(market_data_fresh=False))
        self.assertEqual(len(self.broker.list_orders()), 0)

    def test_quantity_limit_rejected(self):
        self.activate()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(quantity=Decimal("2")))
        self.assertEqual(len(self.broker.list_orders()), 0)

    def test_idempotency_replay(self):
        self.activate()
        intent = self.make_intent()
        first = self.oms.submit(intent)
        second = self.oms.submit(intent)
        self.assertEqual(first.order_id, second.order_id)
        self.assertEqual(self.worker.run_once().acknowledged, 1)
        self.assertEqual(len(self.broker.list_orders()), 1)

    def test_idempotent_replay_survives_lifecycle_stop(self):
        self.activate()
        intent = self.make_intent()
        first = self.oms.submit(intent)
        self.worker.run_once()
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
        self.assertEqual(len(self.broker.list_orders()), 0)

    def test_live_disabled(self):
        self.activate()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(environment=Environment.LIVE))
        self.assertEqual(len(self.broker.list_orders()), 0)

    def test_concurrent_duplicate_submission(self):
        self.activate()
        intent = self.make_intent()
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(lambda _: self.oms.submit(intent), range(8)))
        self.assertEqual(len({result.order_id for result in results}), 1)
        self.assertEqual(len(self.repository.pending_outbox()), 1)

    def test_crash_after_simulator_commit_replays_same_broker_order(self):
        self.activate()
        result = self.oms.submit(self.make_intent())
        class SimulatedProcessCrash(BaseException):
            pass
        def crash(_event):
            raise SimulatedProcessCrash("worker process terminated after broker commit")
        crashed_worker = OutboxWorker(
            self.repository, self.broker, before_ack=crash
        )
        with self.assertRaises(SimulatedProcessCrash):
            crashed_worker.run_once()
        broker_orders_before = self.broker.list_orders()
        self.assertEqual(len(broker_orders_before), 1)

        # Expire lease as if the process stopped and the lease elapsed.
        from datetime import datetime, timedelta, timezone
        from sqlalchemy import update
        from airbase.database import outbox
        with self.repository.engine.begin() as conn:
            conn.execute(update(outbox).values(
                locked_until=datetime.now(timezone.utc) - timedelta(seconds=1),
            ))
        self.repository.close()
        self.repository = OrderRepository(self.db_url)
        self.broker = SimulatedBroker(self.repository)
        self.worker = OutboxWorker(self.repository, self.broker)
        self.reconciler = BrokerReconciler(self.repository, self.broker)
        report = self.reconciler.run_once()
        self.assertEqual(report.reconciled, 1)
        self.assertEqual(self.broker.list_orders(), broker_orders_before)
        self.assertEqual(self.repository.get_order(str(result.order_id))["status"], "ACCEPTED")

    def test_outbox_worker_retry_then_dispatch(self):
        self.activate()
        self.oms.submit(self.make_intent())

        class TransientBrokerFailure:
            def __init__(self, delegate):
                self.delegate = delegate
                self.failed = False
            def submit_event(self, payload):
                if not self.failed:
                    self.failed = True
                    raise TimeoutError("transient simulator transport failure")
                return self.delegate.submit_event(payload)

        flaky = TransientBrokerFailure(self.broker)
        report = OutboxWorker(self.repository, flaky).run_once()
        self.assertEqual(report.retried, 1)
        from datetime import datetime, timedelta, timezone
        from sqlalchemy import update
        from airbase.database import outbox
        with self.repository.engine.begin() as conn:
            conn.execute(update(outbox).values(
                available_at=datetime.now(timezone.utc) - timedelta(seconds=1)
            ))
        report = OutboxWorker(self.repository, flaky).run_once()
        self.assertEqual(report.acknowledged, 1)
        self.assertEqual(len(self.broker.list_orders()), 1)

    def test_outbox_dead_letters_after_bounded_attempts(self):
        self.activate()
        result = self.oms.submit(self.make_intent())
        def fail(_event):
            raise RuntimeError("permanent poison event")
        report = OutboxWorker(
            self.repository, self.broker, max_attempts=1, before_ack=fail
        ).run_once()
        self.assertEqual(report.dead_lettered, 1)
        self.assertEqual(self.repository.get_order(str(result.order_id))["status"], "SUBMISSION_UNKNOWN")
        self.assertEqual(self.repository.claim_outbox(), [])
        self.assertEqual(len(self.repository.dead_lettered_outbox()), 1)
        reconciliation = self.reconciler.run_once()
        self.assertEqual(reconciliation.reconciled, 1)
        self.assertEqual(self.repository.get_order(str(result.order_id))["status"], "ACCEPTED")

    def test_expired_worker_lease_cannot_complete_event(self):
        self.activate()
        result = self.oms.submit(self.make_intent())
        first = self.repository.claim_outbox(1, 30)[0]
        from datetime import datetime, timedelta, timezone
        from sqlalchemy import update
        from airbase.database import outbox
        with self.repository.engine.begin() as conn:
            conn.execute(update(outbox).where(
                outbox.c.event_id == first["event_id"]
            ).values(locked_until=datetime.now(timezone.utc) - timedelta(seconds=1)))
        second = self.repository.claim_outbox(1, 30)[0]
        ack = self.broker.submit_event(second["payload"])
        self.assertFalse(self.repository.complete_outbox(
            first["event_id"], first["lock_token"], str(result.order_id),
            "ACCEPTED", ack.broker_order_id,
        ))
        self.assertTrue(self.repository.complete_outbox(
            second["event_id"], second["lock_token"], str(result.order_id),
            "ACCEPTED", ack.broker_order_id,
        ))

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

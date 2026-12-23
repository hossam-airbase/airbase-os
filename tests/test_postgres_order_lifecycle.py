"""PostgreSQL concurrency and crash-recovery acceptance for the OMS journal."""
import os
import unittest
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from uuid import uuid4

POSTGRES_URL = os.getenv("AIRBASE_TEST_POSTGRES_URL")

@unittest.skipUnless(POSTGRES_URL, "PostgreSQL integration service is not configured")
class PostgreSQLOrderLifecycleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from pathlib import Path
        conninfo = POSTGRES_URL.replace("postgresql+psycopg://", "postgresql://")
        migrations = Path(__file__).parents[1] / "migrations"
        ordered = [
            "0001_tdp001_phase2_postgresql.sql",
            "0002_tdp001_durable_simulator.sql",
            "0004_tdp004_durable_risk.sql",
            "0005_tdp004_dispatch_fence.sql",
            "0006_tdp004_fill_settlement.sql",
            "0007_tdp004_reservation_dispatch_decision.sql",
            "0008_tdp004_safety_audit.sql",
            "0009_tdp004_order_kind.sql",
            "0010_tdp004_protective_dispatch_fence.sql",
            "0014_tdp005_order_lifecycle.sql",
        ]
        with psycopg.connect(conninfo, autocommit=True) as connection:
            for name in ordered:
                connection.execute((migrations / name).read_text(), prepare=False)

    def setUp(self):
        from airbase.database import OrderRepository
        from airbase.domain import Direction, Environment, TradeIntent
        from airbase.order_lifecycle import OrderLifecycleJournal
        self.repository = OrderRepository(POSTGRES_URL)
        self.journal = OrderLifecycleJournal(self.repository.engine)
        intent = TradeIntent(
            account_id=f"OMS-PG-{uuid4()}", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.10"), idempotency_key=uuid4(),
        )
        self.order, _ = self.repository.create_or_get(intent, "SUBMISSION_PENDING")
        self.journal.ensure_initialized(self.order)

    def tearDown(self):
        self.repository.close()

    def test_concurrent_transitions_have_one_serialized_winner(self):
        from airbase.order_lifecycle import IllegalOrderTransition, OrderVersionConflict
        def attempt(target):
            try:
                return self.journal.transition(
                    self.order["order_id"], 1, target, "CONCURRENT_STATE_CHANGE",
                    source="POSTGRES_TEST",
                )
            except (IllegalOrderTransition, OrderVersionConflict):
                return None
        with ThreadPoolExecutor(max_workers=8) as pool:
            outcomes = list(pool.map(attempt, ["ACCEPTED", "SUBMISSION_UNKNOWN"] * 4))
        self.assertEqual(sum(value is not None for value in outcomes), 1)
        events = self.journal.events(self.order["order_id"])
        self.assertEqual([event["aggregate_version"] for event in events], [1, 2])

    def test_restart_preserves_journal_and_recovery_closes_ack_crash_window(self):
        order_id = self.order["order_id"]
        self.repository.update_status(order_id, "ACCEPTED", "simulated-broker-ref")
        self.repository.close()
        from airbase.database import OrderRepository
        from airbase.order_lifecycle import OrderLifecycleJournal
        self.repository = OrderRepository(POSTGRES_URL)
        self.journal = OrderLifecycleJournal(self.repository.engine)
        self.assertEqual(self.journal.reconcile_all(), 1)
        events = self.journal.events(order_id)
        self.assertEqual(events[-1]["to_status"], "ACCEPTED")
        self.assertEqual(events[-1]["source"], "RECOVERY")
        self.assertEqual([event["aggregate_version"] for event in events], [1, 2])

    def test_postgres_trigger_rejects_event_mutation(self):
        from sqlalchemy import update
        from sqlalchemy.exc import DBAPIError
        from airbase.order_lifecycle import order_lifecycle_events
        with self.assertRaises(DBAPIError):
            with self.repository.engine.begin() as conn:
                conn.execute(update(order_lifecycle_events).where(
                    order_lifecycle_events.c.order_id == self.order["order_id"]
                ).values(event_type="TAMPERED"))

    def test_projection_head_and_event_commit_together(self):
        from airbase.order_lifecycle import order_lifecycle_heads
        self.journal.transition(
            self.order["order_id"], 1, "ACCEPTED", "BROKER_ACKNOWLEDGED",
            source="SIMULATOR",
        )
        with self.repository.engine.connect() as conn:
            head = conn.execute(order_lifecycle_heads.select().where(
                order_lifecycle_heads.c.order_id == self.order["order_id"]
            )).mappings().one()
            order = self.repository.get_order(self.order["order_id"])
        self.assertEqual(head["aggregate_version"], 2)
        self.assertEqual(head["status"], "ACCEPTED")
        self.assertEqual(order["status"], "ACCEPTED")


    def test_broker_ack_and_lifecycle_event_rollback_together(self):
        from airbase import database
        claimed = self.repository.claim_outbox(limit=1, lease_seconds=30)[0]
        with patch.object(database, "_journal_order_transition",
                          side_effect=RuntimeError("injected postgres journal failure")):
            with self.assertRaisesRegex(RuntimeError, "injected postgres journal failure"):
                self.repository.complete_outbox(
                    claimed["event_id"], claimed["lock_token"],
                    self.order["order_id"], "ACCEPTED", "pg-broker-deal",
                )
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "SUBMISSION_PENDING")
        pending_for_order = [event for event in self.repository.pending_outbox()
                             if event["aggregate_id"] == self.order["order_id"]]
        self.assertEqual(len(pending_for_order), 1)
        self.assertEqual(len(self.journal.events(self.order["order_id"])), 1)

        self.assertTrue(self.repository.complete_outbox(
            claimed["event_id"], claimed["lock_token"],
            self.order["order_id"], "ACCEPTED", "pg-broker-deal",
        ))
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "ACCEPTED")
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["broker_order_id"], "pg-broker-deal")
        self.assertEqual([event["aggregate_version"] for event in
                          self.journal.events(self.order["order_id"])], [1, 2])
        pending_for_order = [event for event in self.repository.pending_outbox()
                             if event["aggregate_id"] == self.order["order_id"]]
        self.assertEqual(pending_for_order, [])

    def test_broker_fill_and_cancel_facts_update_postgres_projection(self):
        self.repository.apply_broker_order_transition(
            self.order["order_id"], "ACCEPTED", "BROKER_ORDER_ACCEPTED",
            broker_order_id="pg-broker-deal",
        )
        self.repository.apply_broker_order_transition(
            self.order["order_id"], "PARTIALLY_FILLED", "BROKER_PARTIAL_FILL",
            payload={"fill_reference": "pg-fill-1", "filled_quantity": "0.04"},
        )
        self.repository.apply_broker_order_transition(
            self.order["order_id"], "CANCEL_PENDING", "BROKER_CANCEL_REQUESTED",
        )
        self.repository.apply_broker_order_transition(
            self.order["order_id"], "CANCELLED_PARTIAL", "BROKER_CANCELLED_PARTIAL",
        )
        events = self.journal.events(self.order["order_id"])
        self.assertEqual([event["aggregate_version"] for event in events],
                         [1, 2, 3, 4, 5])
        self.assertEqual(events[-1]["to_status"], "CANCELLED_PARTIAL")
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "CANCELLED_PARTIAL")

if __name__ == "__main__":
    unittest.main()

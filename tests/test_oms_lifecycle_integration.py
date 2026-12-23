import tempfile
import unittest
from unittest.mock import patch
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository, outbox
from airbase.domain import Direction, Environment, PlatformState, TradeIntent
from airbase.oms import OrderManagementSystem
from airbase.order_lifecycle import OrderLifecycleJournal
from airbase.outbox import OutboxWorker
from sqlalchemy import select, func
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

    def test_initial_lifecycle_insert_failure_rolls_back_order_and_outbox(self):
        from airbase import database
        with patch.object(database, "_insert_initial_order_lifecycle",
                          side_effect=RuntimeError("injected journal failure")):
            with self.assertRaisesRegex(RuntimeError, "injected journal failure"):
                self.repository.create_or_get(self.intent, "SUBMISSION_PENDING")
        self.assertIsNone(self.repository.get_by_key(
            self.intent.account_id, self.intent.environment.value,
            str(self.intent.idempotency_key),
        ))
        with self.repository.engine.connect() as conn:
            count = conn.execute(select(func.count()).select_from(outbox)).scalar_one()
        self.assertEqual(count, 0)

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


    def test_outbox_ack_projection_and_journal_are_one_transaction(self):
        result = self.oms.submit(self.intent)
        claimed = self.repository.claim_outbox(limit=1, lease_seconds=30)[0]
        from airbase import database
        with patch.object(database, "_journal_order_transition",
                          side_effect=RuntimeError("injected journal failure")):
            with self.assertRaisesRegex(RuntimeError, "injected journal failure"):
                self.repository.complete_outbox(
                    claimed["event_id"], claimed["lock_token"], str(result.order_id),
                    "ACCEPTED", "broker-order-atomic",
                )
        order = self.repository.get_order(str(result.order_id))
        pending = self.repository.pending_outbox()
        self.assertEqual(order["status"], "SUBMISSION_PENDING")
        self.assertEqual(len(pending), 1)
        self.assertEqual(len(self.journal.events(str(result.order_id))), 1)

        self.assertTrue(self.repository.complete_outbox(
            claimed["event_id"], claimed["lock_token"], str(result.order_id),
            "ACCEPTED", "broker-order-atomic",
        ))
        order = self.repository.get_order(str(result.order_id))
        events = self.journal.events(str(result.order_id))
        self.assertEqual(order["status"], "ACCEPTED")
        self.assertEqual(order["broker_order_id"], "broker-order-atomic")
        self.assertEqual([event["aggregate_version"] for event in events], [1, 2])
        self.assertEqual(events[-1]["source"], "DISPATCH")

    def test_broker_rejection_cancel_and_fill_transitions_are_journaled(self):
        rejected, _ = self.repository.create_or_get(self.intent, "SUBMISSION_PENDING")
        self.assertTrue(self.repository.apply_broker_order_transition(
            rejected["order_id"], "REJECTED_BROKER", "BROKER_ORDER_REJECTED",
            payload={"reason_code": "MARKET_CLOSED"},
        ))
        rejected_events = self.journal.events(rejected["order_id"])
        self.assertEqual([event["to_status"] for event in rejected_events],
                         ["SUBMISSION_PENDING", "REJECTED_BROKER"])

        cancel_intent = TradeIntent(
            account_id="OMS-JOURNAL-CANCEL", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.1"), idempotency_key=uuid4(),
        )
        cancelled, _ = self.repository.create_or_get(cancel_intent, "SUBMISSION_PENDING")
        self.repository.apply_broker_order_transition(
            cancelled["order_id"], "ACCEPTED", "BROKER_ORDER_ACCEPTED",
            broker_order_id="broker-cancel-1",
        )
        self.assertEqual(
            self.repository.get_order(cancelled["order_id"])["broker_order_id"],
            "broker-cancel-1",
        )
        self.repository.apply_broker_order_transition(
            cancelled["order_id"], "CANCEL_PENDING", "BROKER_CANCEL_REQUESTED",
        )
        self.repository.apply_broker_order_transition(
            cancelled["order_id"], "CANCELLED", "BROKER_ORDER_CANCELLED",
        )
        cancel_events = self.journal.events(cancelled["order_id"])
        self.assertEqual([event["to_status"] for event in cancel_events],
                         ["SUBMISSION_PENDING", "ACCEPTED", "CANCEL_PENDING", "CANCELLED"])

        fill_intent = TradeIntent(
            account_id="OMS-JOURNAL-FILL", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.1"), idempotency_key=uuid4(),
        )
        filled, _ = self.repository.create_or_get(fill_intent, "SUBMISSION_PENDING")
        self.repository.apply_broker_order_transition(
            filled["order_id"], "ACCEPTED", "BROKER_ORDER_ACCEPTED",
        )
        self.repository.apply_broker_order_transition(
            filled["order_id"], "PARTIALLY_FILLED", "BROKER_PARTIAL_FILL",
            payload={"fill_reference": "fill-1", "filled_quantity": "0.04"},
        )
        self.repository.apply_broker_order_transition(
            filled["order_id"], "FILLED", "BROKER_ORDER_FILLED",
            payload={"fill_reference": "fill-2", "filled_quantity": "0.06"},
        )
        fill_events = self.journal.events(filled["order_id"])
        self.assertEqual([event["to_status"] for event in fill_events],
                         ["SUBMISSION_PENDING", "ACCEPTED", "PARTIALLY_FILLED", "FILLED"])
        self.assertEqual(self.repository.get_order(filled["order_id"])["status"], "FILLED")

    def test_retry_exhaustion_records_unknown_without_releasing_state(self):
        result = self.oms.submit(self.intent)
        claimed = self.repository.claim_outbox(limit=1, lease_seconds=30)[0]
        updated, dead = self.repository.retry_outbox(
            claimed["event_id"], claimed["lock_token"], str(result.order_id),
            1, "simulated ambiguous transport", max_attempts=1,
        )
        self.assertTrue(updated)
        self.assertTrue(dead)
        events = self.journal.events(str(result.order_id))
        self.assertEqual(events[-1]["to_status"], "SUBMISSION_UNKNOWN")
        self.assertEqual(events[-1]["source"], "OUTBOX")

if __name__ == "__main__":
    unittest.main()

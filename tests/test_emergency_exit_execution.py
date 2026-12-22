import unittest
from dataclasses import dataclass
from decimal import Decimal
from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import create_engine, update, select

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository, outbox
from airbase.domain import Direction
from airbase.emergency_exit import (
    EmergencyExitDispatchGuard, EmergencyExitExecutor, EmergencyExitPolicy,
)
from airbase.outbox import OutboxWorker
from airbase.reconciliation import BrokerReconciler
from airbase.safety import DurableRiskStore
from airbase.safety_audit import AuditedSafetyController, AuthenticatedOperator


@dataclass
class Position:
    account_id: str = "acct"
    environment: str = "DEMO"
    instrument: str = "EURUSD"
    net_quantity: Decimal = Decimal("2")
    version: int = 3


class Authorizer:
    def authorize(self, credential, permission, account_id, environment):
        if credential != "trusted":
            raise PermissionError("invalid operator session")
        return AuthenticatedOperator("operator", "test-issuer", "session")


class EmergencyExitExecutionTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite+pysqlite:///:memory:", future=True,
            connect_args={"check_same_thread": False})
        self.repository = OrderRepository(engine=self.engine)
        self.broker = SimulatedBroker(self.repository)
        self.position = Position()
        self.context = {
            "broker_connected": True, "reconciliation_status": "MATCHED",
            "quote_age_seconds": 0.1, "max_quote_age_seconds": 2.0,
        }
        self.policy = EmergencyExitPolicy()
        lookup = lambda account, env, instrument: self.position
        context = lambda account, env, instrument: self.context
        self.executor = EmergencyExitExecutor(
            self.repository, self.policy, lookup, context)
        self.guard = EmergencyExitDispatchGuard(self.policy, lookup, context)

    def tearDown(self):
        self.repository.close()

    def test_protective_exit_dispatches_through_outbox_even_when_entry_kill_switch_active(self):
        AuditedSafetyController(self.engine, Authorizer()).set_kill_switch(
            "acct", "DEMO", True, "stop new entries", "trusted")
        row, created = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "emergency drawdown",
            uuid4())
        self.assertTrue(created)
        worker = OutboxWorker(
            self.repository, self.broker,
            safety_store=DurableRiskStore(self.engine),
            protective_exit_validator=self.guard,
        )
        report = worker.run_once()
        self.assertEqual(report.acknowledged, 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"], "ACCEPTED")
        ack = self.broker.find_by_client_order_id(row["order_id"])
        self.assertIsNotNone(ack)
        self.assertTrue(ack.accepted)

    def test_same_protective_exit_idempotency_key_returns_existing_order(self):
        key = uuid4()
        first, created = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", key)
        second, created_again = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", key)
        self.assertTrue(created)
        self.assertFalse(created_again)
        self.assertEqual(first["order_id"], second["order_id"])

    def test_missing_reduce_only_broker_capability_blocks_exit_before_submission(self):
        row, _ = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", uuid4())
        worker = OutboxWorker(
            self.repository, object(), safety_store=DurableRiskStore(self.engine),
            protective_exit_validator=self.guard)
        report = worker.run_once()
        self.assertEqual(report.blocked, 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"],
                         "PROTECTIVE_EXIT_BLOCKED")

    def test_transient_reconciliation_drift_defers_exit_without_blocking_intent(self):
        row, _ = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", uuid4())
        self.context["reconciliation_status"] = "DRIFT"
        worker = OutboxWorker(
            self.repository, self.broker, safety_store=DurableRiskStore(self.engine),
            protective_exit_validator=self.guard)
        report = worker.run_once()
        self.assertEqual(report.retried, 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"],
                         "PROTECTIVE_EXIT_PENDING")
        self.assertIsNone(self.broker.find_by_client_order_id(row["order_id"]))

    def test_crash_after_broker_commit_recovers_ack_without_duplicate_or_stale_revalidation(self):
        row, _ = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", uuid4())
        failed = {"once": False}
        def crash_once(event):
            if not failed["once"]:
                failed["once"] = True
                raise RuntimeError("simulated crash after broker commit")
        safety = DurableRiskStore(self.engine)
        first = OutboxWorker(
            self.repository, self.broker, safety_store=safety,
            protective_exit_validator=self.guard, before_ack=crash_once)
        first_report = first.run_once()
        self.assertEqual(first_report.retried, 1)
        self.assertEqual(len(self.broker.list_orders()), 1)

        with self.engine.begin() as conn:
            conn.execute(update(outbox).where(
                outbox.c.aggregate_id == row["order_id"]
            ).values(available_at=datetime.now(timezone.utc)))
        # The position version changes after broker acceptance. Recovery must
        # reconcile the existing client reference, not re-run stale preflight.
        self.position.version += 1
        second = OutboxWorker(
            self.repository, self.broker, safety_store=safety,
            protective_exit_validator=self.guard)
        second_report = second.run_once()
        self.assertEqual(second_report.acknowledged, 1)
        self.assertEqual(len(self.broker.list_orders()), 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"], "ACCEPTED")

    def test_ambiguous_protective_dispatch_is_not_resubmitted_and_reconciles_later(self):
        row, _ = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", uuid4())
        with self.engine.connect() as conn:
            event = conn.execute(select(outbox).where(
                outbox.c.aggregate_id == row["order_id"]
            )).mappings().one()
        safety = DurableRiskStore(self.engine)
        self.assertEqual(safety.authorize_protective_dispatch(event["payload"]), "AUTHORIZED")
        worker = OutboxWorker(
            self.repository, self.broker, safety_store=safety,
            protective_exit_validator=self.guard)
        report = worker.run_once()
        self.assertEqual(report.blocked, 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"],
                         "PROTECTIVE_EXIT_UNKNOWN")
        self.assertEqual(self.broker.list_orders(), {})

        # Simulate a late broker visibility response for the already in-flight request.
        self.broker.submit_reduce_only_exit(event["payload"])
        reconciled = BrokerReconciler(self.repository, self.broker).run_once()
        self.assertEqual(reconciled.reconciled, 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"], "ACCEPTED")
        self.assertEqual(len(self.broker.list_orders()), 1)

    def test_stale_position_version_prevents_broker_submission(self):
        row, _ = self.executor.request_exit(
            "acct", "DEMO", "EURUSD", Decimal("1"), "risk breach", uuid4())
        self.position.version += 1
        worker = OutboxWorker(
            self.repository, self.broker, safety_store=DurableRiskStore(self.engine),
            protective_exit_validator=self.guard)
        report = worker.run_once()
        self.assertEqual(report.acknowledged, 0)
        self.assertEqual(report.blocked, 1)
        self.assertEqual(self.repository.get_order(row["order_id"])["status"],
                         "PROTECTIVE_EXIT_BLOCKED")
        self.assertIsNone(self.broker.find_by_client_order_id(row["order_id"]))


if __name__ == "__main__":
    unittest.main()

"""PostgreSQL migration, concurrency and restart integration tests."""
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from uuid import uuid4

POSTGRES_URL = os.getenv("AIRBASE_TEST_POSTGRES_URL")


@unittest.skipUnless(POSTGRES_URL, "PostgreSQL integration service is not configured")
class PostgreSQLPersistenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from pathlib import Path
        conninfo = POSTGRES_URL.replace("postgresql+psycopg://", "postgresql://")
        migration_dir = Path(__file__).parents[1] / "migrations"
        with psycopg.connect(conninfo, autocommit=True) as connection:
            connection.execute((migration_dir / "0001_tdp001_phase2_postgresql.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0002_tdp001_durable_simulator.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0004_tdp004_durable_risk.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0005_tdp004_dispatch_fence.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0006_tdp004_fill_settlement.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0007_tdp004_reservation_dispatch_decision.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0008_tdp004_safety_audit.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0009_tdp004_order_kind.sql").read_text(), prepare=False)
            connection.execute((migration_dir / "0010_tdp004_protective_dispatch_fence.sql").read_text(), prepare=False)
            connection.execute("TRUNCATE risk_exposure_reservations, risk_kill_switches, risk_account_locks, outbox_events, simulated_broker_orders, orders CASCADE")

    def setUp(self):
        from airbase.broker import SimulatedBroker
        from airbase.database import OrderRepository
        from airbase.domain import Direction, Environment, TradeIntent
        from airbase.oms import OrderManagementSystem
        from airbase.outbox import OutboxWorker
        from airbase.reconciliation import BrokerReconciler
        from airbase.risk import RiskGate, RiskPolicy
        from airbase.domain import PlatformState

        self.repository = OrderRepository(POSTGRES_URL)
        self.broker = SimulatedBroker(self.repository)
        self.lifecycle_state = PlatformState.TRADING
        self.risk = RiskGate(RiskPolicy(max_order_quantity=Decimal("1")))
        self.oms = OrderManagementSystem(self.repository, self.risk, lambda: self.lifecycle_state)
        self.worker = OutboxWorker(self.repository, self.broker)
        self.reconciler = BrokerReconciler(self.repository, self.broker)
        self.intent_type = TradeIntent
        self.direction = Direction
        self.environment = Environment

    def tearDown(self):
        self.repository.close()

    def intent(self, account, key):
        return self.intent_type(
            account_id=account, environment=self.environment.DEMO,
            instrument="EURUSD", direction=self.direction.BUY,
            quantity=Decimal("0.10"), idempotency_key=key,
        )

    def test_concurrent_idempotency_across_connections(self):
        account, key = f"PG-SIM-{uuid4()}", uuid4()
        intent = self.intent(account, key)
        with ThreadPoolExecutor(max_workers=12) as pool:
            results = list(pool.map(lambda _: self.oms.submit(intent), range(12)))
        self.assertEqual(len({r.order_id for r in results}), 1)
        self.assertEqual(len(self.repository.pending_outbox()), 1)
        self.assertEqual(self.worker.run_once(limit=5).acknowledged, 1)

    def test_simulated_broker_client_reference_is_concurrency_safe(self):
        client_id = str(uuid4())
        payload = {
            "order_id": client_id, "client_order_id": client_id,
            "idempotency_key": str(uuid4()), "account_id": f"SIM-{uuid4()}",
            "environment": "DEMO", "instrument": "EURUSD",
            "direction": "BUY", "quantity": "0.10",
        }
        with ThreadPoolExecutor(max_workers=12) as pool:
            acknowledgements = list(pool.map(
                lambda _: self.broker.submit_event(payload), range(12)
            ))
        self.assertEqual(len({ack.broker_order_id for ack in acknowledgements}), 1)
        self.assertIsNotNone(self.broker.find_by_client_order_id(client_id))

    def test_workers_claim_distinct_events(self):
        account = f"PG-SIM-{uuid4()}"
        for _ in range(12):
            self.oms.submit(self.intent(account, uuid4()))
        with ThreadPoolExecutor(max_workers=2) as pool:
            claims = list(pool.map(lambda _: self.repository.claim_outbox(6, 60), range(2)))
        ids = [row["event_id"] for claim in claims for row in claim]
        self.assertEqual(len(ids), 12)
        self.assertEqual(len(set(ids)), 12)

    def test_oms_reads_persistent_kill_switch_before_entry(self):
        from airbase.safety import DurableRiskStore
        from airbase.safety_audit import AuditedSafetyController, AuthenticatedOperator
        from airbase.oms import OrderManagementSystem
        from airbase.risk import RiskGate, RiskPolicy
        from airbase.domain import PlatformState
        class CIAuth:
            def authorize(self, credential, permission, account_id, environment):
                return AuthenticatedOperator("ci-operator", "ci-issuer", "ci-session")
        account = f"PG-KILL-{uuid4()}"
        store = DurableRiskStore(self.repository.engine)
        AuditedSafetyController(self.repository.engine, CIAuth()).set_kill_switch(
            account, "DEMO", True, "operator emergency stop", "ci-credential")
        oms = OrderManagementSystem(
            self.repository, RiskGate(RiskPolicy(max_order_quantity=Decimal("1"))),
            lambda: PlatformState.TRADING, safety_store=store
        )
        with self.assertRaisesRegex(PermissionError, "KILL_SWITCH_ACTIVE"):
            oms.submit(self.intent(account, uuid4()))

    def test_durable_kill_switch_and_concurrent_reservation_limit(self):
        from airbase.safety import DurableRiskStore, ReservationLimitExceeded
        from airbase.safety_audit import AuditedSafetyController, AuthenticatedOperator
        class CIAuth:
            def authorize(self, credential, permission, account_id, environment):
                return AuthenticatedOperator("ci-operator", "ci-issuer", "ci-session")
        store = DurableRiskStore(self.repository.engine)
        audit = AuditedSafetyController(self.repository.engine, CIAuth())
        account = f"PG-RISK-{uuid4()}"
        audit.set_kill_switch(account, "DEMO", True, "test stop", "ci-credential")
        self.assertTrue(DurableRiskStore(self.repository.engine).kill_switch_active(account, "DEMO"))
        self.assertTrue(audit.verify_chain(account, "DEMO"))

        def reserve(_):
            try:
                return store.reserve_exposure(
                    account, "DEMO", "EURUSD", str(uuid4()),
                    Decimal("60"), Decimal("100"), ttl_seconds=120
                )
            except ReservationLimitExceeded:
                return None

        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(reserve, range(8)))
        self.assertEqual(sum(result is not None for result in results), 1)

    def test_concurrent_protective_exit_dispatch_fence_is_single_authorization(self):
        from airbase.safety import DurableRiskStore
        store = DurableRiskStore(self.repository.engine)
        account = f"PG-PROTECT-{uuid4()}"
        payload = {
            "account_id": account, "environment": "DEMO",
            "idempotency_key": str(uuid4()), "order_id": str(uuid4()),
        }
        with ThreadPoolExecutor(max_workers=8) as pool:
            decisions = list(pool.map(
                lambda _: store.authorize_protective_dispatch(payload), range(8)))
        self.assertEqual(decisions.count("AUTHORIZED"), 1)
        self.assertEqual(decisions.count("UNCERTAIN"), 7)

    def test_postgres_safety_audit_rejects_mutation_and_verifies_hash_chain(self):
        from sqlalchemy import delete
        from airbase.safety_audit import (
            AuditedSafetyController, AuthenticatedOperator, audit_events,
        )
        class CIAuth:
            def authorize(self, credential, permission, account_id, environment):
                return AuthenticatedOperator("ci-operator", "ci-issuer", "ci-session")
        account = f"PG-AUDIT-{uuid4()}"
        audit = AuditedSafetyController(self.repository.engine, CIAuth())
        audit.set_kill_switch(account, "DEMO", True, "audit immutable test", "ci-credential")
        self.assertTrue(audit.verify_chain(account, "DEMO"))
        with self.assertRaises(Exception):
            with self.repository.engine.begin() as conn:
                conn.execute(delete(audit_events).where(
                    audit_events.c.account_id == account,
                    audit_events.c.environment == "DEMO",
                ))

    def test_restart_replay_and_reconciliation(self):
        account = f"PG-SIM-{uuid4()}"
        result = self.oms.submit(self.intent(account, uuid4()))
        event = self.repository.claim_outbox(1, 60)[0]
        ack = self.broker.submit_event(event["payload"])
        self.assertTrue(ack.accepted)
        self.repository.close()

        from airbase.database import OrderRepository
        from airbase.broker import SimulatedBroker
        from airbase.outbox import OutboxWorker
        from airbase.reconciliation import BrokerReconciler
        self.repository = OrderRepository(POSTGRES_URL)
        self.broker = SimulatedBroker(self.repository)
        self.reconciler = BrokerReconciler(self.repository, self.broker)
        # Expire lease to model worker/process loss before acknowledgement.
        from datetime import datetime, timedelta, timezone
        from sqlalchemy import update
        from airbase.database import outbox
        with self.repository.engine.begin() as conn:
            conn.execute(update(outbox).where(
                outbox.c.aggregate_id == str(result.order_id)
            ).values(locked_until=datetime.now(timezone.utc) - timedelta(seconds=1)))
        report = self.reconciler.run_once()
        self.assertEqual(report.reconciled, 1)
        self.assertIsNotNone(self.broker.find_by_client_order_id(str(result.order_id)))
        self.assertEqual(self.repository.get_order(str(result.order_id))["status"], "ACCEPTED")


if __name__ == "__main__":
    unittest.main()

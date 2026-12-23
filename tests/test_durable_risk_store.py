import unittest
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from uuid import uuid4
from sqlalchemy import create_engine, update
from sqlalchemy.pool import StaticPool
from airbase.safety import DurableRiskStore, ReservationLimitExceeded, reservations
from airbase.safety_audit import AuditedSafetyController, AuthenticatedOperator

class DurableRiskStoreTests(unittest.TestCase):
    def setUp(self):
        self.engine=create_engine("sqlite+pysqlite:///:memory:",future=True,
            connect_args={"check_same_thread":False},poolclass=StaticPool)
        self.store=DurableRiskStore(self.engine)
        class TestAuthorizer:
            def authorize(self, credential, permission, account_id, environment):
                if credential != "valid-session":
                    raise PermissionError("invalid session")
                return AuthenticatedOperator("operator-7", "test-issuer", "session-1")
        self.audit = AuditedSafetyController(self.engine, TestAuthorizer())

    def tearDown(self):
        self.engine.dispose()

    def test_kill_switch_persists_across_store_instances(self):
        self.audit.set_kill_switch("acct","DEMO",True,"operator stop","valid-session")
        restarted=DurableRiskStore(self.engine)
        self.assertTrue(restarted.kill_switch_active("acct","DEMO"))
        self.audit.set_kill_switch("acct","DEMO",False,"resume after review","valid-session")
        self.assertFalse(self.store.kill_switch_active("acct","DEMO"))

    def test_safety_mutation_requires_verified_session_and_audit_chain_is_valid(self):
        with self.assertRaises(PermissionError):
            self.audit.set_kill_switch("acct", "DEMO", True, "bad credential", "forged")
        self.audit.set_kill_switch("acct", "DEMO", True, "activate", "valid-session")
        self.audit.set_kill_switch("acct", "DEMO", False, "deactivate", "valid-session")
        self.assertTrue(self.audit.verify_chain("acct", "DEMO"))
        with self.engine.begin() as conn:
            with self.assertRaises(Exception):
                conn.exec_driver_sql("DELETE FROM risk_safety_audit_events")

    def test_legacy_kill_switch_mutation_is_disabled(self):
        with self.assertRaisesRegex(PermissionError, "UNAUTHENTICATED_SAFETY_MUTATION_DISABLED"):
            self.store.set_kill_switch("acct", "DEMO", True, "reason", "operator")

    def test_reservation_idempotency_and_release(self):
        key=str(uuid4())
        first=self.store.reserve_exposure("acct","DEMO","EURUSD",key,
            Decimal("40"),Decimal("100"))
        second=self.store.reserve_exposure("acct","DEMO","EURUSD",key,
            Decimal("40"),Decimal("100"))
        self.assertEqual(first,second)
        self.assertTrue(self.store.release_reservation(first))
        self.assertFalse(self.store.release_reservation(first))

    def test_dispatch_fence_blocks_after_kill_switch(self):
        self.audit.set_kill_switch("acct", "DEMO", True, "emergency stop", "valid-session")
        decision = self.store.authorize_dispatch({
            "account_id": "acct", "environment": "DEMO",
            "idempotency_key": str(uuid4()),
        })
        self.assertEqual(decision, "BLOCKED")

    def test_repeated_dispatch_authorization_becomes_uncertain(self):
        payload = {"account_id": "acct", "environment": "DEMO",
                   "idempotency_key": str(uuid4()), "order_id": str(uuid4())}
        self.assertEqual(self.store.authorize_dispatch(payload), "AUTHORIZED")
        self.audit.set_kill_switch("acct", "DEMO", True, "stop after dispatch", "valid-session")
        self.assertEqual(self.store.authorize_dispatch(payload), "UNCERTAIN")

    def test_expired_reservation_blocks_outbox_dispatch(self):
        key = str(uuid4())
        self.store.reserve_exposure("acct", "DEMO", "EURUSD", key,
            Decimal("10"), Decimal("100"), ttl_seconds=1)
        with self.engine.begin() as conn:
            conn.execute(update(reservations).where(
                reservations.c.account_id == "acct",
                reservations.c.environment == "DEMO",
                reservations.c.idempotency_key == key,
            ).values(expires_at=__import__("datetime").datetime(2000, 1, 1)))
        decision = self.store.authorize_dispatch({
            "account_id": "acct", "environment": "DEMO",
            "idempotency_key": key, "order_id": str(uuid4()),
        })
        self.assertEqual(decision, "BLOCKED_RESERVATION")

    def test_reservation_rejects_overcommit(self):
        self.store.reserve_exposure("acct","DEMO","EURUSD",str(uuid4()),
            Decimal("70"),Decimal("100"))
        with self.assertRaises(ReservationLimitExceeded):
            self.store.reserve_exposure("acct","DEMO","GBPUSD",str(uuid4()),
                Decimal("40"),Decimal("100"))

    def test_idempotency_payload_conflict_rejected(self):
        key=str(uuid4())
        self.store.reserve_exposure("acct","DEMO","EURUSD",key,Decimal("10"),Decimal("100"))
        with self.assertRaises(ValueError):
            self.store.reserve_exposure("acct","DEMO","EURUSD",key,Decimal("11"),Decimal("100"))

if __name__=="__main__":
    unittest.main()

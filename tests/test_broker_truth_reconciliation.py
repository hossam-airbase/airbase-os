import unittest
from dataclasses import replace
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool

from airbase.broker_truth import BrokerAccountTruth, BrokerTruthReconciler
from airbase.position_ledger import AccountExposureReconciler, PositionLedgerRepository
from airbase.reservation_settlement import FillBackedReservationSettlement
from airbase.safety import DurableRiskStore, reservations


class FakeBrokerTruth:
    def __init__(self, truth):
        self.truth = truth

    def fetch_account_truth(self, account_id, environment):
        return self.truth


class BrokerTruthReconciliationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite+pysqlite:///:memory:", future=True,
            connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.ledger = PositionLedgerRepository(self.engine)
        self.settlement = FillBackedReservationSettlement(self.engine)
        self.store = DurableRiskStore(self.engine)
        self.exposure = AccountExposureReconciler(self.ledger)
        self.account = "broker-account"
        self.order_id = str(uuid4())
        self.reservation_id = self.store.reserve_exposure(
            self.account, "DEMO", "EURUSD", str(uuid4()),
            Decimal("200000"), Decimal("300000"))
        self.assertTrue(self.store.associate_order(self.reservation_id, self.order_id))

    def tearDown(self):
        self.engine.dispose()

    def truth(self, *, fills=None, orders=None, positions=None):
        return BrokerAccountTruth(
            account_id=self.account, environment="DEMO",
            captured_at=datetime.now(timezone.utc),
            orders=orders or [], fills=fills or [], positions=positions or [],
            currency="USD", balance=Decimal("10000"), equity=Decimal("10000"),
            available_funds=Decimal("9000"), margin_used=Decimal("1000"),
            orders_complete=True, fills_complete=True, positions_complete=True,
        )

    def reconciler(self, truth):
        return BrokerTruthReconciler(
            FakeBrokerTruth(truth), self.ledger, self.settlement, self.exposure)

    def test_fill_consumes_reservation_only_after_broker_position_matches(self):
        fill = {
            "account_id": self.account, "environment": "DEMO",
            "instrument": "EURUSD", "broker_fill_id": "fill-001",
            "order_id": self.order_id, "direction": "BUY",
            "quantity": "1", "price": "1.1", "account_notional": "110000",
            "currency": "USD",
        }
        truth = self.truth(
            fills=[fill],
            orders=[{"account_id": self.account, "environment": "DEMO",
                     "client_order_id": self.order_id, "status": "FILLED"}],
            positions=[{"instrument": "EURUSD", "net_quantity": "1"}],
        )
        report = self.reconciler(truth).reconcile_account(self.account, "DEMO")
        self.assertEqual(report.position_status, "MATCHED")
        self.assertEqual(report.fills_inserted, 1)
        self.assertEqual(report.reservations_consumed, 1)
        with self.engine.connect() as conn:
            status = conn.execute(select(reservations.c.status).where(
                reservations.c.reservation_id == self.reservation_id)).scalar_one()
        self.assertEqual(status, "CONSUMED")

    def test_position_drift_keeps_fill_reservation_held(self):
        fill = {
            "account_id": self.account, "environment": "DEMO",
            "instrument": "EURUSD", "broker_fill_id": "fill-002",
            "order_id": self.order_id, "direction": "BUY",
            "quantity": "1", "price": "1.1", "account_notional": "110000",
            "currency": "USD",
        }
        truth = self.truth(
            fills=[fill],
            orders=[{"account_id": self.account, "environment": "DEMO",
                     "client_order_id": self.order_id, "status": "FILLED"}],
            positions=[{"instrument": "EURUSD", "net_quantity": "0.5"}],
        )
        report = self.reconciler(truth).reconcile_account(self.account, "DEMO")
        self.assertEqual(report.position_status, "DRIFT")
        self.assertEqual(report.reservations_consumed, 0)
        with self.engine.connect() as conn:
            status = conn.execute(select(reservations.c.status).where(
                reservations.c.reservation_id == self.reservation_id)).scalar_one()
        self.assertEqual(status, "SETTLED_PENDING_RECONCILIATION")

    def test_broker_confirmed_unfilled_cancel_releases_reservation(self):
        truth = self.truth(orders=[{
            "account_id": self.account, "environment": "DEMO",
            "client_order_id": self.order_id, "status": "CANCELLED",
        }])
        report = self.reconciler(truth).reconcile_account(self.account, "DEMO")
        self.assertEqual(report.reservations_released, 1)
        with self.engine.connect() as conn:
            status = conn.execute(select(reservations.c.status).where(
                reservations.c.reservation_id == self.reservation_id)).scalar_one()
        self.assertEqual(status, "RELEASED")

    def test_incomplete_broker_snapshot_cannot_release_or_consume_holds(self):
        truth = replace(self.truth(orders=[{
            "account_id": self.account, "environment": "DEMO",
            "client_order_id": self.order_id, "status": "CANCELLED",
        }]), fills_complete=False)
        with self.assertRaisesRegex(ValueError, "incomplete"):
            self.reconciler(truth).reconcile_account(self.account, "DEMO")
        with self.engine.connect() as conn:
            status = conn.execute(select(reservations.c.status).where(
                reservations.c.reservation_id == self.reservation_id)).scalar_one()
        self.assertEqual(status, "ACTIVE")

    def test_scope_mismatch_rejected_before_mutation(self):
        truth = self.truth()
        wrong = BrokerAccountTruth(
            account_id="other-account", environment="DEMO",
            captured_at=truth.captured_at, orders=[], fills=[], positions=[],
            currency="USD", balance=Decimal("1"), equity=Decimal("1"),
            available_funds=Decimal("1"), margin_used=Decimal("0"),
            orders_complete=True, fills_complete=True, positions_complete=True,
        )
        with self.assertRaisesRegex(ValueError, "scope mismatch"):
            self.reconciler(wrong).reconcile_account(self.account, "DEMO")


if __name__ == "__main__":
    unittest.main()

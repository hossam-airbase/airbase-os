import unittest
from decimal import Decimal
from uuid import uuid4
from sqlalchemy import create_engine, select
from sqlalchemy.pool import StaticPool

from airbase.safety import DurableRiskStore, reservations
from airbase.reservation_settlement import FillBackedReservationSettlement, settlements
from airbase.position_ledger import AccountExposureReconciler, FillInput, PositionLedgerRepository


class ReservationSettlementTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite+pysqlite:///:memory:", future=True,
            connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.store = DurableRiskStore(self.engine)
        self.settlement = FillBackedReservationSettlement(self.engine)
        self.key = str(uuid4())
        self.order_id = str(uuid4())
        self.reservation_id = self.store.reserve_exposure(
            "acct", "DEMO", "EURUSD", self.key, Decimal("100"), Decimal("200"))
        self.assertTrue(self.store.associate_order(self.reservation_id, self.order_id))

    def tearDown(self):
        self.engine.dispose()

    def test_position_ledger_replays_fill_into_reservation_settlement(self):
        ledger = PositionLedgerRepository(self.engine, reservation_settlement=self.settlement)
        fill = FillInput(
            account_id="acct", environment="DEMO", instrument="EURUSD",
            broker_fill_id="broker-fill-1", direction="BUY",
            quantity=Decimal("0.5"), price=Decimal("1.2"),
            order_id=self.order_id, account_notional=Decimal("0.6"),
        )
        self.assertTrue(ledger.record_fill(fill))
        self.assertFalse(ledger.record_fill(fill))
        self.assertTrue(self.settlement.mark_order_terminal(self.order_id))
        matched = AccountExposureReconciler(ledger).reconcile(
            "acct", "DEMO", [{"instrument": "EURUSD", "net_quantity": "0.5"}])
        self.assertEqual(matched.status, "MATCHED")
        self.assertTrue(self.settlement.confirm_position_reconciled(
            self.order_id, matched.run_id))

    def test_late_fill_after_confirmed_release_is_quarantined(self):
        self.assertTrue(self.settlement.release_confirmed_unfilled(self.order_id))
        self.assertTrue(self.settlement.record_fill(
            "acct", "DEMO", self.order_id, "late-fill", Decimal("10")))
        with self.engine.connect() as conn:
            status = conn.execute(select(reservations.c.status).where(
                reservations.c.reservation_id == self.reservation_id)).scalar_one()
        self.assertEqual(status, "SETTLEMENT_EXCEPTION")

    def test_fill_exceeding_reserved_notional_is_quarantined(self):
        self.assertTrue(self.settlement.record_fill(
            "acct", "DEMO", self.order_id, "fill-over", Decimal("150")))
        with self.engine.connect() as conn:
            row = conn.execute(select(reservations).where(
                reservations.c.reservation_id == self.reservation_id)).mappings().one()
        self.assertEqual(row["status"], "SETTLEMENT_EXCEPTION")
        self.assertFalse(self.settlement.mark_order_terminal(self.order_id))
        self.assertFalse(self.settlement.confirm_position_reconciled(self.order_id, str(uuid4())))

    def test_fill_settlement_is_idempotent_and_held_until_position_reconciliation(self):
        self.assertTrue(self.settlement.record_fill(
            "acct", "DEMO", self.order_id, "fill-1", Decimal("45")))
        self.assertFalse(self.settlement.record_fill(
            "acct", "DEMO", self.order_id, "fill-1", Decimal("45")))
        with self.assertRaisesRegex(ValueError, "conflicting settlement payload"):
            self.settlement.record_fill(
                "acct", "DEMO", self.order_id, "fill-1", Decimal("46"))
        with self.engine.connect() as conn:
            row = conn.execute(select(reservations).where(
                reservations.c.reservation_id == self.reservation_id)).mappings().one()
        self.assertEqual(row["status"], "PARTIALLY_FILLED")
        self.assertFalse(self.settlement.confirm_position_reconciled(self.order_id, str(uuid4())))
        self.assertTrue(self.settlement.record_fill(
            "acct", "DEMO", self.order_id, "fill-2", Decimal("55"),
            order_terminal=True))
        ledger = PositionLedgerRepository(self.engine)
        for fill_id in ("fill-1", "fill-2"):
            ledger.record_fill(FillInput(
                account_id="acct", environment="DEMO", instrument="EURUSD",
                broker_fill_id=fill_id, direction="BUY", quantity=Decimal("0.5"),
                price=Decimal("1.2"), order_id=self.order_id,
            ))
        matched = AccountExposureReconciler(ledger).reconcile(
            "acct", "DEMO", [{"instrument": "EURUSD", "net_quantity": "1.0"}])
        self.assertTrue(self.settlement.confirm_position_reconciled(
            self.order_id, matched.run_id))
        with self.engine.connect() as conn:
            row = conn.execute(select(reservations).where(
                reservations.c.reservation_id == self.reservation_id)).mappings().one()
            self.assertEqual(row["status"], "CONSUMED")
            self.assertEqual(conn.execute(select(settlements)).rowcount, -1)


if __name__ == "__main__":
    unittest.main()

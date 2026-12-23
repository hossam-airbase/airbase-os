import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

from airbase.database import OrderRepository
from sqlalchemy import select
from airbase.position_ledger import (
    fills,
    AccountExposureReconciler, FillCorrectionInput, FillInput, ManagementState,
    PositionLedgerRepository, PositionManager,
)


class PositionLedgerTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self.temp_dir.name) / "ledger.db"
        self.orders = OrderRepository(f"sqlite+pysqlite:///{db_path}")
        self.ledger = PositionLedgerRepository(self.orders.engine)
        self.account = "DEMO-LEDGER-1"

    def tearDown(self):
        self.orders.close()
        self.temp_dir.cleanup()

    def fill(self, broker_id, direction, quantity, price, commission="0"):
        return FillInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            broker_fill_id=broker_id, direction=direction,
            quantity=Decimal(quantity), price=Decimal(price),
            commission=Decimal(commission), currency="USD",
        )

    def test_partial_fills_weighted_average_and_realized_pnl(self):
        self.assertTrue(self.ledger.record_fill(self.fill("F-1", "BUY", "1", "100", "0.5")))
        self.assertTrue(self.ledger.record_fill(self.fill("F-2", "BUY", "0.5", "110", "0.25")))
        self.assertTrue(self.ledger.record_fill(self.fill("F-3", "SELL", "0.5", "120", "0.25")))
        p = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("130")
        )
        self.assertEqual(p.net_quantity, Decimal("1.0"))
        self.assertAlmostEqual(float(p.average_entry_price), 103.3333333333, places=8)
        self.assertAlmostEqual(float(p.realized_pnl), 8.3333333333, places=8)
        self.assertAlmostEqual(float(p.unrealized_pnl), 26.6666666667, places=8)
        self.assertEqual(p.fees_total, Decimal("1.00"))

    def test_duplicate_fill_delivery_is_idempotent(self):
        f = self.fill("F-DUP", "BUY", "0.2", "1.1")
        self.assertTrue(self.ledger.record_fill(f))
        self.assertFalse(self.ledger.record_fill(f))
        p = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.2")
        )
        self.assertEqual(p.net_quantity, Decimal("0.2"))
        self.assertEqual(p.version, 1)


    def test_conflicting_duplicate_fill_identity_is_rejected(self):
        original = self.fill("F-CONFLICT", "BUY", "0.2", "1.1", "0.01")
        self.assertTrue(self.ledger.record_fill(original))
        conflicting = self.fill("F-CONFLICT", "BUY", "0.3", "1.1", "0.01")
        with self.assertRaisesRegex(ValueError, "conflicting ledger payload"):
            self.ledger.record_fill(conflicting)
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.2")
        )
        self.assertEqual(position.net_quantity, Decimal("0.2"))
        self.assertEqual(position.version, 1)

    def test_fill_can_reduce_flatten_and_reverse_position(self):
        self.ledger.record_fill(self.fill("F-LONG", "BUY", "1", "100"))
        self.ledger.record_fill(self.fill("F-REVERSE", "SELL", "1.5", "90"))
        p = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("80")
        )
        self.assertEqual(p.net_quantity, Decimal("-0.5"))
        self.assertEqual(p.average_entry_price, Decimal("90"))
        self.assertEqual(p.realized_pnl, Decimal("-10.0"))

    def test_financing_is_signed_and_idempotent(self):
        self.ledger.record_fill(self.fill("F-FIN", "BUY", "1", "100"))
        self.assertTrue(self.ledger.record_financing(
            self.account, "DEMO", "EURUSD", Decimal("-1.25"), "swap:2026-12-22"
        ))
        self.assertFalse(self.ledger.record_financing(
            self.account, "DEMO", "EURUSD", Decimal("-1.25"), "swap:2026-12-22"
        ))
        p = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("100")
        )
        self.assertEqual(p.financing_total, Decimal("-1.25"))


    def test_void_correction_rebuilds_projection_without_mutating_original_fill(self):
        self.ledger.record_fill(self.fill("F-VOID", "BUY", "1", "100", "0.5"))
        self.ledger.record_fill(self.fill("F-KEEP", "BUY", "0.5", "110", "0.25"))
        self.assertTrue(self.ledger.record_fill_correction(FillCorrectionInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            original_broker_fill_id="F-VOID", broker_correction_id="C-VOID-1",
            action="VOID", reason="Broker confirmed execution cancellation",
        )))
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("120")
        )
        self.assertEqual(position.net_quantity, Decimal("0.5"))
        self.assertEqual(position.average_entry_price, Decimal("110"))
        self.assertEqual(position.fees_total, Decimal("0.25"))
        with self.orders.engine.connect() as conn:
            original = conn.execute(
                select(fills).where(fills.c.broker_fill_id == "F-VOID")
            ).mappings().one()
        self.assertEqual(original["quantity"], Decimal("1.000000000000"))

    def test_replace_correction_replays_fills_and_financing(self):
        self.ledger.record_fill(self.fill("F-REPLACE", "BUY", "1", "100", "1"))
        self.ledger.record_financing(
            self.account, "DEMO", "EURUSD", Decimal("-2"),
            "finance:correction-replay",
        )
        self.assertTrue(self.ledger.record_fill_correction(FillCorrectionInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            original_broker_fill_id="F-REPLACE", broker_correction_id="C-REPLACE-1",
            action="REPLACE", reason="Broker corrected execution details",
            replacement_direction="SELL", replacement_quantity=Decimal("0.4"),
            replacement_price=Decimal("105"), replacement_commission=Decimal("0.2"),
        )))
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("100")
        )
        self.assertEqual(position.net_quantity, Decimal("-0.4"))
        self.assertEqual(position.average_entry_price, Decimal("105"))
        self.assertEqual(position.realized_pnl, Decimal("0"))
        self.assertEqual(position.fees_total, Decimal("0.2"))
        self.assertEqual(position.financing_total, Decimal("-2"))

    def test_duplicate_correction_delivery_is_idempotent(self):
        self.ledger.record_fill(self.fill("F-CORR-DUP", "BUY", "1", "100"))
        correction = FillCorrectionInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            original_broker_fill_id="F-CORR-DUP", broker_correction_id="C-DUP",
            action="VOID", reason="Duplicate correction delivery",
        )
        self.assertTrue(self.ledger.record_fill_correction(correction))
        self.assertFalse(self.ledger.record_fill_correction(correction))

    def test_account_snapshot_is_persisted(self):
        snapshot = self.ledger.record_account_snapshot(
            self.account, "DEMO", "USD", Decimal("10000"), Decimal("10100"),
            Decimal("8000"), Decimal("500"),
        )
        self.assertTrue(snapshot)

    def test_reconciliation_detects_local_only_broker_only_and_quantity_drift(self):
        self.ledger.record_fill(self.fill("F-EUR", "BUY", "1", "1.1"))
        reconciler = AccountExposureReconciler(self.ledger)
        result = reconciler.reconcile(self.account, "DEMO", [
            {"instrument": "GBPUSD", "net_quantity": "2"},
            {"instrument": "EURUSD", "net_quantity": "0.5"},
        ])
        self.assertEqual(result.status, "DRIFT")
        self.assertEqual(result.discrepancy_count, 2)
        manager = PositionManager()
        self.assertEqual(
            manager.assess(result, broker_connected=True, entry_authorized=False),
            ManagementState.EXIT_ONLY,
        )



    def test_account_exposure_aggregates_gross_net_and_unrealized_pnl(self):
        self.ledger.record_fill(self.fill("F-EUR", "BUY", "1", "1.1"))
        self.ledger.record_fill(FillInput(
            account_id=self.account, environment="DEMO", instrument="GBPUSD",
            broker_fill_id="F-GBP", direction="SELL", quantity=Decimal("2"),
            price=Decimal("1.25"),
        ))
        exposure = self.ledger.calculate_account_exposure(
            self.account, "DEMO",
            {"EURUSD": Decimal("1.2"), "GBPUSD": Decimal("1.3")},
        )
        self.assertEqual(exposure.gross_notional, Decimal("3.8"))
        self.assertEqual(exposure.net_notional, Decimal("-1.4"))
        self.assertEqual(exposure.unrealized_pnl, Decimal("0.0"))
        self.assertEqual(exposure.position_count, 2)

    def test_account_exposure_rejects_missing_marks(self):
        self.ledger.record_fill(self.fill("F-MARK", "BUY", "1", "1.1"))
        with self.assertRaises(ValueError):
            self.ledger.calculate_account_exposure(self.account, "DEMO", {})

    def test_stale_broker_snapshot_is_rejected(self):
        from datetime import datetime, timedelta, timezone
        reconciler = AccountExposureReconciler(self.ledger)
        now = datetime.now(timezone.utc)
        reconciler.reconcile(
            self.account, "DEMO", [], captured_at=now
        )
        with self.assertRaises(ValueError):
            reconciler.reconcile(
                self.account, "DEMO", [], captured_at=now - timedelta(seconds=1)
            )

    def test_empty_broker_snapshot_detects_local_only_position(self):
        self.ledger.record_fill(self.fill("F-LOCAL", "BUY", "0.3", "1.1"))
        result = AccountExposureReconciler(self.ledger).reconcile(
            self.account, "DEMO", []
        )
        self.assertEqual(result.status, "DRIFT")
        self.assertEqual(result.discrepancy_count, 1)

    def test_matched_reconciliation_keeps_management_active_after_entry_expiry(self):
        self.ledger.record_fill(self.fill("F-MATCH", "BUY", "1", "1.1"))
        result = AccountExposureReconciler(self.ledger).reconcile(
            self.account, "DEMO", [{"instrument": "EURUSD", "net_quantity": "1"}]
        )
        self.assertEqual(result.status, "MATCHED")
        manager = PositionManager()
        self.assertEqual(
            manager.assess(result, broker_connected=True, entry_authorized=False),
            ManagementState.ACTIVE,
        )
        self.assertEqual(
            manager.assess(result, broker_connected=False, entry_authorized=True),
            ManagementState.DEGRADED,
        )


if __name__ == "__main__":
    unittest.main()

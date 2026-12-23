"""PostgreSQL concurrency and restart tests for the TDP-003 ledger."""
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from uuid import uuid4

POSTGRES_URL = os.getenv("AIRBASE_TEST_POSTGRES_URL")


@unittest.skipUnless(POSTGRES_URL, "PostgreSQL integration service is not configured")
class PostgreSQLPositionLedgerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from pathlib import Path
        conninfo = POSTGRES_URL.replace("postgresql+psycopg://", "postgresql://")
        migration_dir = Path(__file__).parents[1] / "migrations"
        with psycopg.connect(conninfo, autocommit=True) as connection:
            for name in (
                "0001_tdp001_phase2_postgresql.sql",
                "0002_tdp001_durable_simulator.sql",
                "0003_tdp003_position_ledger.sql",
                "0004_tdp003_fill_corrections.sql",
            ):
                connection.execute((migration_dir / name).read_text(), prepare=False)

    def setUp(self):
        from airbase.database import OrderRepository
        from airbase.position_ledger import PositionLedgerRepository
        self.orders = OrderRepository(POSTGRES_URL)
        self.ledger = PositionLedgerRepository(self.orders.engine)
        self.account = f"PG-LEDGER-{uuid4()}"

    def tearDown(self):
        self.orders.close()

    def fill(self, broker_id, quantity="0.1", price="1.1000"):
        from airbase.position_ledger import FillInput
        return FillInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            broker_fill_id=broker_id, direction="BUY",
            quantity=Decimal(quantity), price=Decimal(price),
        )

    def test_concurrent_duplicate_fill_is_ingested_once(self):
        fill = self.fill(f"F-{uuid4()}", quantity="0.25")
        with ThreadPoolExecutor(max_workers=12) as pool:
            outcomes = list(pool.map(lambda _: self.ledger.record_fill(fill), range(12)))
        self.assertEqual(sum(outcomes), 1)
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.2")
        )
        self.assertEqual(position.net_quantity, Decimal("0.25"))
        self.assertEqual(position.version, 1)

    def test_concurrent_fills_serialize_position_projection(self):
        fills = [self.fill(f"F-{uuid4()}", price=str(Decimal("1.1000") + Decimal(i) / 10000))
                 for i in range(12)]
        with ThreadPoolExecutor(max_workers=12) as pool:
            outcomes = list(pool.map(self.ledger.record_fill, fills))
        self.assertTrue(all(outcomes))
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.2")
        )
        self.assertEqual(position.net_quantity, Decimal("1.2"))
        self.assertEqual(position.version, 12)
        self.assertAlmostEqual(float(position.average_entry_price), 1.10055, places=8)

    def test_projection_survives_repository_restart(self):
        self.assertTrue(self.ledger.record_fill(self.fill("F-RESTART", "0.4", "1.25")))
        self.orders.close()
        from airbase.database import OrderRepository
        from airbase.position_ledger import PositionLedgerRepository
        self.orders = OrderRepository(POSTGRES_URL)
        self.ledger = PositionLedgerRepository(self.orders.engine)
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.30")
        )
        self.assertEqual(position.net_quantity, Decimal("0.4"))
        self.assertEqual(position.average_entry_price, Decimal("1.25"))




    def test_postgres_duplicate_correction_delivery_is_idempotent(self):
        from airbase.position_ledger import FillCorrectionInput
        self.ledger.record_fill(self.fill("F-PG-CORR-DUP", "0.2", "1.1"))
        correction = FillCorrectionInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            original_broker_fill_id="F-PG-CORR-DUP",
            broker_correction_id="C-PG-DUP", action="VOID",
            reason="Broker cancellation",
        )
        self.assertTrue(self.ledger.record_fill_correction(correction))
        self.assertFalse(self.ledger.record_fill_correction(correction))
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.2")
        )
        self.assertEqual(position.net_quantity, Decimal("0"))

    def test_postgres_fill_correction_is_immutable_and_replayable(self):
        from sqlalchemy import text
        from airbase.position_ledger import FillCorrectionInput
        self.ledger.record_fill(self.fill("F-PG-CORR", "1", "1.1"))
        correction = FillCorrectionInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            original_broker_fill_id="F-PG-CORR", broker_correction_id="C-PG-1",
            action="REPLACE", reason="Broker correction",
            replacement_direction="BUY", replacement_quantity=Decimal("0.5"),
            replacement_price=Decimal("1.2"),
            replacement_commission=Decimal("0.01"),
        )
        self.assertTrue(self.ledger.record_fill_correction(correction))
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.3")
        )
        self.assertEqual(position.net_quantity, Decimal("0.5"))
        self.assertEqual(position.average_entry_price, Decimal("1.2"))
        with self.assertRaises(Exception):
            with self.orders.engine.begin() as conn:
                conn.execute(text(
                    "UPDATE fill_corrections SET reason = 'tampered' "
                    "WHERE account_id = :account AND broker_correction_id = 'C-PG-1'"
                ), {"account": self.account})

    def test_postgres_rejects_mutation_of_immutable_fill_facts(self):
        from sqlalchemy import text
        self.assertTrue(self.ledger.record_fill(self.fill("F-IMMUTABLE", "0.1", "1.1")))
        with self.assertRaises(Exception):
            with self.orders.engine.begin() as conn:
                conn.execute(text(
                    "UPDATE fills SET price = 9.99 "
                    "WHERE account_id = :account AND broker_fill_id = :fill"
                ), {"account": self.account, "fill": "F-IMMUTABLE"})

    def test_reconciliation_records_broker_only_and_local_only_positions(self):
        self.ledger.record_fill(self.fill("F-LOCAL", "0.2", "1.1"))
        from airbase.position_ledger import AccountExposureReconciler
        result = AccountExposureReconciler(self.ledger).reconcile(
            self.account, "DEMO",
            [{"instrument": "GBPUSD", "net_quantity": "0.5"}],
        )
        self.assertEqual(result.status, "DRIFT")
        self.assertEqual(result.discrepancy_count, 2)


    def test_postgres_conflicting_duplicate_fill_is_rejected_without_projection_change(self):
        original = self.fill("F-PG-CONFLICT", quantity="0.2", price="1.1000")
        self.assertTrue(self.ledger.record_fill(original))
        conflicting = self.fill("F-PG-CONFLICT", quantity="0.3", price="1.1000")
        with self.assertRaisesRegex(ValueError, "conflicting ledger payload"):
            self.ledger.record_fill(conflicting)
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.2")
        )
        self.assertEqual(position.net_quantity, Decimal("0.2"))
        self.assertEqual(position.version, 1)

    def test_postgres_unrelated_source_event_conflict_is_not_suppressed(self):
        from sqlalchemy.exc import IntegrityError
        first = self.fill("F-PG-SOURCE-1", quantity="0.1", price="1.1000")
        second = self.fill("F-PG-SOURCE-2", quantity="0.2", price="1.2000")
        self.assertTrue(self.ledger.record_fill(first, source_event_key="source:unique"))
        with self.assertRaises(IntegrityError):
            self.ledger.record_fill(second, source_event_key="source:unique")
        position = self.ledger.get_position(
            self.account, "DEMO", "EURUSD", Decimal("1.3")
        )
        self.assertEqual(position.net_quantity, Decimal("0.1"))
        self.assertEqual(position.version, 1)


    def test_postgres_settlement_recovers_across_ledger_and_settlement_crash_boundaries(self):
        """A restart between independent commits converges without double effects."""
        from airbase.safety import DurableRiskStore, reservations
        from airbase.reservation_settlement import FillBackedReservationSettlement, settlements
        from airbase.position_ledger import AccountExposureReconciler, FillInput
        from sqlalchemy import select

        store = DurableRiskStore(self.orders.engine)
        settlement = FillBackedReservationSettlement(self.orders.engine)
        order_id, key = str(uuid4()), str(uuid4())
        reservation_id = store.reserve_exposure(
            self.account, "DEMO", "EURUSD", key, Decimal("100"), Decimal("200"))
        self.assertTrue(store.associate_order(reservation_id, order_id))
        self.assertEqual(store.authorize_dispatch({
            "account_id": self.account, "environment": "DEMO",
            "idempotency_key": key, "order_id": order_id,
        }), "AUTHORIZED")
        fill = FillInput(
            account_id=self.account, environment="DEMO", instrument="EURUSD",
            broker_fill_id=f"F-CRASH-{uuid4()}", direction="BUY",
            quantity=Decimal("0.5"), price=Decimal("1.2"), order_id=order_id)

        # Crash A: ledger commit succeeds; settlement commit has not happened.
        self.assertTrue(self.ledger.record_fill(fill))
        self.orders.close()
        from airbase.database import OrderRepository
        from airbase.position_ledger import PositionLedgerRepository
        self.orders = OrderRepository(POSTGRES_URL)
        self.ledger = PositionLedgerRepository(self.orders.engine)
        store = DurableRiskStore(self.orders.engine)
        settlement = FillBackedReservationSettlement(self.orders.engine)
        position = self.ledger.get_position(self.account, "DEMO", "EURUSD", Decimal("1.2"))
        self.assertEqual((position.net_quantity, position.version), (Decimal("0.5"), 1))
        self.assertFalse(self.ledger.record_fill(fill))
        from airbase.safety import reservations
        from sqlalchemy import select
        with self.orders.engine.connect() as conn:
            recovered_hold = conn.execute(select(reservations).where(
                reservations.c.reservation_id == reservation_id
            )).mappings().one()
        self.assertEqual(recovered_hold["order_id"], order_id)
        self.assertEqual(recovered_hold["status"], "SUBMITTING")
        # Assert the exact account/environment/order predicate used by settlement.
        with self.orders.engine.connect() as conn:
            matching_holds = conn.execute(select(reservations).where(
                reservations.c.account_id == self.account,
                reservations.c.environment == "DEMO",
                reservations.c.order_id == order_id,
            )).mappings().all()
        self.assertEqual(len(matching_holds), 1, (
            "Restarted reservation must be addressable by the settlement scope; "
            f"account={self.account!r}, order={order_id!r}, "
            f"recovered_order={recovered_hold['order_id']!r}, "
            f"matching={len(matching_holds)}"
        ))
        with self.orders.engine.connect() as conn:
            prior_settlement = conn.execute(select(settlements).where(
                settlements.c.account_id == self.account,
                settlements.c.environment == "DEMO",
                settlements.c.broker_fill_id == fill.broker_fill_id,
            )).mappings().first()
        self.assertIsNone(prior_settlement, (
            "Settlement must not exist before the crash-window recovery operation."
        ))
        self.assertTrue(settlement.record_fill(
            self.account, "DEMO", order_id, fill.broker_fill_id, Decimal("0.6")))

        # Crash B: settlement commit succeeds; terminal/reconcile processing waits.
        self.orders.close()
        self.orders = OrderRepository(POSTGRES_URL)
        self.ledger = PositionLedgerRepository(self.orders.engine)
        settlement = FillBackedReservationSettlement(self.orders.engine)
        self.assertFalse(settlement.record_fill(
            self.account, "DEMO", order_id, fill.broker_fill_id, Decimal("0.6")))
        with self.orders.engine.connect() as conn:
            hold = conn.execute(select(reservations).where(
                reservations.c.reservation_id == reservation_id)).mappings().one()
            self.assertEqual(hold["status"], "PARTIALLY_FILLED")
            self.assertEqual(conn.execute(select(settlements).where(
                settlements.c.order_id == order_id)).scalar_one_or_none() is not None, True)

        self.assertTrue(settlement.mark_order_terminal(order_id))
        matched = AccountExposureReconciler(self.ledger).reconcile(
            self.account, "DEMO", [{"instrument": "EURUSD", "net_quantity": "0.5"}])
        self.assertEqual(matched.status, "MATCHED")
        self.assertTrue(settlement.confirm_position_reconciled(order_id, matched.run_id))
        with self.orders.engine.connect() as conn:
            final_hold = conn.execute(select(reservations).where(
                reservations.c.reservation_id == reservation_id)).mappings().one()
            self.assertEqual(final_hold["status"], "CONSUMED")
            self.assertEqual(conn.execute(select(settlements).where(
                settlements.c.order_id == order_id)).scalar_one_or_none() is not None, True)




if __name__ == "__main__":
    unittest.main()

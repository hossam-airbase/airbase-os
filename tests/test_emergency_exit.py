import unittest
from dataclasses import dataclass
from decimal import Decimal
from uuid import uuid4

from airbase.domain import Direction
from airbase.emergency_exit import EmergencyExitPolicy, EmergencyExitRejected


@dataclass
class Position:
    account_id: str = "acct"
    environment: str = "DEMO"
    instrument: str = "EURUSD"
    net_quantity: Decimal = Decimal("2")
    version: int = 7


class EmergencyExitTests(unittest.TestCase):
    def setUp(self):
        self.policy = EmergencyExitPolicy()
        self.position = Position()

    def build(self, quantity=Decimal("1")):
        return self.policy.build(
            self.position, quantity, broker_connected=True,
            reconciliation_status="MATCHED", quote_age_seconds=0.2,
            max_quote_age_seconds=2.0, reason="risk breach",
            idempotency_key=uuid4(),
        )

    def test_long_exit_is_sell_and_reduce_only(self):
        request = self.build()
        self.assertEqual(request.direction, Direction.SELL)
        self.assertTrue(request.reduce_only)
        self.policy.revalidate(request, self.position)

    def test_short_exit_is_buy(self):
        self.position.net_quantity = Decimal("-2")
        request = self.build()
        self.assertEqual(request.direction, Direction.BUY)

    def test_cannot_exit_more_than_open_quantity(self):
        with self.assertRaisesRegex(EmergencyExitRejected, "EXIT_QUANTITY_EXCEEDS_OPEN_POSITION"):
            self.build(Decimal("2.1"))

    def test_rejects_stale_position_version(self):
        request = self.build()
        changed = Position(version=8)
        with self.assertRaisesRegex(EmergencyExitRejected, "EXIT_POSITION_VERSION_STALE"):
            self.policy.revalidate(request, changed)

    def test_rejects_stale_market_data_and_unmatched_reconciliation(self):
        with self.assertRaisesRegex(EmergencyExitRejected, "EXIT_MARKET_DATA_STALE"):
            self.policy.build(self.position, Decimal("1"), broker_connected=True,
                reconciliation_status="MATCHED", quote_age_seconds=3,
                max_quote_age_seconds=2, reason="risk", idempotency_key=uuid4())
        with self.assertRaisesRegex(EmergencyExitRejected, "POSITION_RECONCILIATION_NOT_MATCHED"):
            self.policy.build(self.position, Decimal("1"), broker_connected=True,
                reconciliation_status="DRIFT", quote_age_seconds=0,
                max_quote_age_seconds=2, reason="risk", idempotency_key=uuid4())

    def test_rejects_flat_position(self):
        self.position.net_quantity = Decimal("0")
        with self.assertRaises(EmergencyExitRejected):
            self.build()


if __name__ == "__main__":
    unittest.main()

import unittest
from decimal import Decimal
from uuid import uuid4

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, PlatformState, TradeIntent
from airbase.lifecycle import LifecycleManager
from airbase.oms import OrderManagementSystem
from airbase.risk import RiskGate, RiskPolicy


class VerticalSliceTests(unittest.TestCase):
    def setUp(self):
        self.lifecycle = LifecycleManager()
        self.repository = OrderRepository(":memory:")
        self.broker = SimulatedBroker()
        self.risk = RiskGate(RiskPolicy(max_order_quantity=Decimal("1")))
        self.oms = OrderManagementSystem(
            self.repository, self.broker, self.risk, lambda: self.lifecycle.state
        )

    def tearDown(self):
        self.repository.close()

    def make_intent(self, **overrides):
        values = dict(
            account_id="SIM-ACCOUNT", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY, quantity=Decimal("0.1"),
            idempotency_key=uuid4(), market_data_fresh=True,
        )
        values.update(overrides)
        return TradeIntent(**values)

    def test_lifecycle_start_stop(self):
        self.assertEqual(self.lifecycle.start(), PlatformState.READY)
        self.assertEqual(self.lifecycle.stop(), PlatformState.OFFLINE)

    def test_risk_rejects_when_not_trading(self):
        self.lifecycle.start()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent())
        self.assertEqual(self.broker.submission_count, 0)

    def test_stale_market_data_rejected(self):
        self.lifecycle.start()
        self.lifecycle.enable_simulated_trading()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(market_data_fresh=False))
        self.assertEqual(self.broker.submission_count, 0)

    def test_quantity_limit_rejected(self):
        self.lifecycle.start()
        self.lifecycle.enable_simulated_trading()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(quantity=Decimal("2")))
        self.assertEqual(self.broker.submission_count, 0)

    def test_idempotency(self):
        self.lifecycle.start()
        self.lifecycle.enable_simulated_trading()
        intent = self.make_intent()
        first = self.oms.submit(intent)
        second = self.oms.submit(intent)
        self.assertEqual(first.order_id, second.order_id)
        self.assertEqual(self.broker.submission_count, 1)

    def test_live_disabled(self):
        self.lifecycle.start()
        self.lifecycle.enable_simulated_trading()
        with self.assertRaises(PermissionError):
            self.oms.submit(self.make_intent(environment=Environment.LIVE))
        self.assertEqual(self.broker.submission_count, 0)


if __name__ == "__main__":
    unittest.main()

import unittest
from decimal import Decimal
from uuid import uuid4

from airbase.domain import Direction, Environment, PlatformState, TradeIntent
from airbase.risk import RiskContext, RiskGate, RiskPolicy


class RiskHardeningTests(unittest.TestCase):
    def setUp(self):
        self.intent = TradeIntent(
            account_id="SIM-ACCOUNT", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.1"), idempotency_key=uuid4(),
        )
        self.policy = RiskPolicy(
            max_order_quantity=Decimal("1"),
            max_open_positions=4,
            max_order_notional=Decimal("1000"),
            max_account_exposure_fraction=Decimal("0.50"),
            max_instrument_exposure_fraction=Decimal("0.20"),
            max_daily_loss_fraction=Decimal("0.03"),
            max_drawdown_fraction=Decimal("0.10"),
            max_spread_bps=Decimal("8"),
            max_market_data_age_ms=1500,
        )
        self.gate = RiskGate(self.policy)
        self.context = RiskContext(
            open_position_count=1,
            estimated_order_notional=Decimal("100"),
            account_equity=Decimal("10000"),
            account_exposure=Decimal("3000"),
            instrument_exposure_after_order=Decimal("1000"),
            daily_realized_pnl=Decimal("-50"),
            peak_equity=Decimal("10500"),
            spread_bps=Decimal("2"),
            market_data_age_ms=200,
            kill_switch_active=False, trading_halted=False,
            broker_connected=True, reconciliation_clean=True,
            snapshot_version="acct-snapshot-42",
        )

    def test_healthy_snapshot_approves_and_records_versions(self):
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING, context=self.context
        )
        self.assertTrue(result.approved)
        self.assertEqual(result.policy_version, "bootstrap-v1")
        self.assertEqual(result.snapshot_version, "acct-snapshot-42")

    def test_kill_switch_blocks_entries(self):
        from dataclasses import replace
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, kill_switch_active=True),
        )
        self.assertEqual(result.reason, "KILL_SWITCH_ACTIVE")

    def test_broker_disconnect_blocks_entries(self):
        from dataclasses import replace
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, broker_connected=False),
        )
        self.assertEqual(result.reason, "BROKER_DISCONNECTED")

    def test_reconciliation_drift_blocks_entries(self):
        from dataclasses import replace
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, reconciliation_clean=False),
        )
        self.assertEqual(result.reason, "RECONCILIATION_NOT_CLEAN")

    def test_daily_loss_limit(self):
        from dataclasses import replace
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, daily_realized_pnl=Decimal("-400")),
        )
        self.assertEqual(result.reason, "DAILY_LOSS_LIMIT")

    def test_drawdown_limit(self):
        from dataclasses import replace
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, account_equity=Decimal("9000")),
        )
        self.assertEqual(result.reason, "MAX_DRAWDOWN")

    def test_spread_and_data_age_limits(self):
        from dataclasses import replace
        wide = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, spread_bps=Decimal("9")),
        )
        stale = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING,
            context=replace(self.context, market_data_age_ms=1501),
        )
        self.assertEqual(wide.reason, "SPREAD_LIMIT")
        self.assertEqual(stale.reason, "MARKET_DATA_AGE_LIMIT")

    def test_missing_context_fails_closed_when_advanced_limits_enabled(self):
        result = self.gate.evaluate_decision(self.intent, PlatformState.TRADING)
        self.assertEqual(result.reason, "RISK_CONTEXT_MISSING")

    def test_missing_required_risk_telemetry_fails_closed(self):
        result = self.gate.evaluate_decision(
            self.intent, PlatformState.TRADING, context=RiskContext()
        )
        self.assertEqual(result.reason, "RISK_CONTEXT_KILL_SWITCH_STATE_MISSING")

    def test_policy_rejects_invalid_fraction(self):
        with self.assertRaises(ValueError):
            RiskPolicy(
                max_order_quantity=Decimal("1"),
                max_drawdown_fraction=Decimal("1.2"),
            )


if __name__ == "__main__":
    unittest.main()

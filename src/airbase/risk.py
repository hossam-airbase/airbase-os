"""Deterministic pre-trade risk controls.

Strategies never call this module to place orders. The OMS invokes the gate
before persisting an order intent. Missing telemetry fails closed whenever a
corresponding limit is configured.
"""
from dataclasses import dataclass
from decimal import Decimal

from airbase.domain import Environment, PlatformState, TradeIntent


ZERO = Decimal("0")


@dataclass(frozen=True)
class RiskPolicy:
    max_order_quantity: Decimal
    allow_demo: bool = True
    allow_live: bool = False
    version: str = "bootstrap-v1"
    max_open_positions: int | None = None
    max_order_notional: Decimal | None = None
    max_account_exposure_fraction: Decimal | None = None
    max_instrument_exposure_fraction: Decimal | None = None
    max_daily_loss_fraction: Decimal | None = None
    max_drawdown_fraction: Decimal | None = None
    max_spread_bps: Decimal | None = None
    max_market_data_age_ms: int | None = None

    def __post_init__(self) -> None:
        if self.max_order_quantity <= ZERO:
            raise ValueError("Maximum order quantity must be positive.")
        for name in (
            "max_order_notional", "max_account_exposure_fraction",
            "max_instrument_exposure_fraction", "max_daily_loss_fraction",
            "max_drawdown_fraction", "max_spread_bps",
        ):
            value = getattr(self, name)
            if value is not None and value <= ZERO:
                raise ValueError(f"{name} must be positive when configured.")
        for name in ("max_account_exposure_fraction", "max_instrument_exposure_fraction",
                     "max_daily_loss_fraction", "max_drawdown_fraction"):
            value = getattr(self, name)
            if value is not None and value > Decimal("1"):
                raise ValueError(f"{name} cannot exceed 1.")
        if self.max_open_positions is not None and self.max_open_positions < 0:
            raise ValueError("max_open_positions cannot be negative.")
        if self.max_market_data_age_ms is not None and self.max_market_data_age_ms <= 0:
            raise ValueError("max_market_data_age_ms must be positive.")


@dataclass(frozen=True)
class RiskContext:
    """Fresh, account-scoped telemetry required for configured portfolio limits.

    Exposure values are absolute marked exposure in account currency. P&L is
    signed. The provider must supply a coherent snapshot, not mixed timestamps.
    """
    kill_switch_active: bool | None = None
    trading_halted: bool | None = None
    broker_connected: bool | None = None
    reconciliation_clean: bool | None = None
    open_position_count: int | None = None
    estimated_order_notional: Decimal | None = None
    account_equity: Decimal | None = None
    account_exposure: Decimal | None = None
    instrument_exposure_after_order: Decimal | None = None
    daily_realized_pnl: Decimal | None = None
    peak_equity: Decimal | None = None
    spread_bps: Decimal | None = None
    market_data_age_ms: int | None = None
    snapshot_version: str | None = None


@dataclass(frozen=True)
class RiskDecision:
    approved: bool
    reason: str
    policy_version: str
    snapshot_version: str | None = None


@dataclass
class RiskGate:
    policy: RiskPolicy

    def evaluate_decision(
        self, intent: TradeIntent, state: PlatformState,
        live_entry_authorized: bool = False,
        context: RiskContext | None = None,
    ) -> RiskDecision:
        def reject(reason: str) -> RiskDecision:
            return RiskDecision(False, reason, self.policy.version,
                                context.snapshot_version if context else None)

        if state != PlatformState.TRADING:
            return reject("PLATFORM_NOT_TRADING")
        if not intent.market_data_fresh:
            return reject("STALE_MARKET_DATA")
        if intent.quantity > self.policy.max_order_quantity:
            return reject("ORDER_QUANTITY_LIMIT")
        if intent.environment == Environment.DEMO and not self.policy.allow_demo:
            return reject("DEMO_TRADING_DISABLED")
        if intent.environment == Environment.LIVE:
            if not self.policy.allow_live:
                return reject("LIVE_TRADING_DISABLED_IN_BOOTSTRAP")
            if not live_entry_authorized:
                return reject("LIVE_ENTRY_AUTHORIZATION_REQUIRED")

        context_required = any(value is not None for value in (
            self.policy.max_open_positions, self.policy.max_order_notional,
            self.policy.max_account_exposure_fraction,
            self.policy.max_instrument_exposure_fraction,
            self.policy.max_daily_loss_fraction, self.policy.max_drawdown_fraction,
            self.policy.max_spread_bps, self.policy.max_market_data_age_ms,
        ))
        if context is None and context_required:
            return reject("RISK_CONTEXT_MISSING")

        if context is not None:
            if context.kill_switch_active is None:
                return reject("RISK_CONTEXT_KILL_SWITCH_STATE_MISSING")
            if context.kill_switch_active:
                return reject("KILL_SWITCH_ACTIVE")
            if context.trading_halted is None:
                return reject("RISK_CONTEXT_TRADING_HALT_STATE_MISSING")
            if context.trading_halted:
                return reject("TRADING_HALTED")
            if context.broker_connected is None:
                return reject("RISK_CONTEXT_BROKER_STATUS_MISSING")
            if not context.broker_connected:
                return reject("BROKER_DISCONNECTED")
            if context.reconciliation_clean is None:
                return reject("RISK_CONTEXT_RECONCILIATION_STATUS_MISSING")
            if not context.reconciliation_clean:
                return reject("RECONCILIATION_NOT_CLEAN")

            if self.policy.max_open_positions is not None:
                if context.open_position_count is None:
                    return reject("RISK_CONTEXT_OPEN_POSITION_COUNT_MISSING")
                if context.open_position_count >= self.policy.max_open_positions:
                    return reject("MAX_OPEN_POSITIONS")

            if self.policy.max_order_notional is not None:
                if context.estimated_order_notional is None:
                    return reject("RISK_CONTEXT_ORDER_NOTIONAL_MISSING")
                if context.estimated_order_notional > self.policy.max_order_notional:
                    return reject("ORDER_NOTIONAL_LIMIT")

            for limit_name, exposure, equity in (
                ("ACCOUNT", context.account_exposure,
                 context.account_equity),
                ("INSTRUMENT", context.instrument_exposure_after_order,
                 context.account_equity),
            ):
                limit = (self.policy.max_account_exposure_fraction
                         if limit_name == "ACCOUNT"
                         else self.policy.max_instrument_exposure_fraction)
                if limit is None:
                    continue
                if exposure is None or equity is None or equity <= ZERO:
                    return reject(f"RISK_CONTEXT_{limit_name}_EXPOSURE_MISSING")
                if exposure / equity > limit:
                    return reject(f"{limit_name}_EXPOSURE_LIMIT")

            if self.policy.max_daily_loss_fraction is not None:
                if context.daily_realized_pnl is None or context.account_equity is None:
                    return reject("RISK_CONTEXT_DAILY_LOSS_MISSING")
                if context.account_equity <= ZERO:
                    return reject("INVALID_ACCOUNT_EQUITY")
                loss_fraction = max(ZERO, -context.daily_realized_pnl) / context.account_equity
                if loss_fraction >= self.policy.max_daily_loss_fraction:
                    return reject("DAILY_LOSS_LIMIT")

            if self.policy.max_drawdown_fraction is not None:
                if context.peak_equity is None or context.account_equity is None:
                    return reject("RISK_CONTEXT_DRAWDOWN_MISSING")
                if context.peak_equity <= ZERO:
                    return reject("INVALID_PEAK_EQUITY")
                drawdown = max(ZERO, context.peak_equity - context.account_equity) / context.peak_equity
                if drawdown >= self.policy.max_drawdown_fraction:
                    return reject("MAX_DRAWDOWN")

            if self.policy.max_spread_bps is not None:
                if context.spread_bps is None:
                    return reject("RISK_CONTEXT_SPREAD_MISSING")
                if context.spread_bps > self.policy.max_spread_bps:
                    return reject("SPREAD_LIMIT")

            if self.policy.max_market_data_age_ms is not None:
                if context.market_data_age_ms is None:
                    return reject("RISK_CONTEXT_MARKET_DATA_AGE_MISSING")
                if context.market_data_age_ms > self.policy.max_market_data_age_ms:
                    return reject("MARKET_DATA_AGE_LIMIT")

        return RiskDecision(True, "APPROVED", self.policy.version,
                            context.snapshot_version if context else None)

    def evaluate(
        self, intent: TradeIntent, state: PlatformState,
        live_entry_authorized: bool = False,
        context: RiskContext | None = None,
    ) -> tuple[bool, str]:
        decision = self.evaluate_decision(intent, state, live_entry_authorized, context)
        return decision.approved, decision.reason

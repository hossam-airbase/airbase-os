from dataclasses import dataclass
from decimal import Decimal

from airbase.domain import Environment, PlatformState, TradeIntent


@dataclass(frozen=True)
class RiskPolicy:
    max_order_quantity: Decimal
    allow_demo: bool = True
    allow_live: bool = False


@dataclass
class RiskGate:
    policy: RiskPolicy

    def evaluate(
        self, intent: TradeIntent, state: PlatformState,
        live_entry_authorized: bool = False,
    ) -> tuple[bool, str]:
        if state != PlatformState.TRADING:
            return False, "PLATFORM_NOT_TRADING"
        if not intent.market_data_fresh:
            return False, "STALE_MARKET_DATA"
        if intent.quantity > self.policy.max_order_quantity:
            return False, "ORDER_QUANTITY_LIMIT"
        if intent.environment == Environment.DEMO and not self.policy.allow_demo:
            return False, "DEMO_TRADING_DISABLED"
        if intent.environment == Environment.LIVE:
            if not self.policy.allow_live:
                return False, "LIVE_TRADING_DISABLED_IN_BOOTSTRAP"
            if not live_entry_authorized:
                return False, "LIVE_ENTRY_AUTHORIZATION_REQUIRED"
        return True, "APPROVED"

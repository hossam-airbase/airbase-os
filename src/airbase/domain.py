from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum
from uuid import UUID


class PlatformState(StrEnum):
    OFFLINE = "OFFLINE"
    STARTING = "STARTING"
    READY = "READY"
    MANAGING = "MANAGING"
    TRADING = "TRADING"
    STOPPING = "STOPPING"
    DEGRADED = "DEGRADED"


class Environment(StrEnum):
    DEMO = "DEMO"
    LIVE = "LIVE"


class Direction(StrEnum):
    BUY = "BUY"
    SELL = "SELL"


class OrderStatus(StrEnum):
    SUBMISSION_PENDING = "SUBMISSION_PENDING"
    ACCEPTED = "ACCEPTED"
    SUBMISSION_UNKNOWN = "SUBMISSION_UNKNOWN"


@dataclass(frozen=True)
class TradeIntent:
    account_id: str
    environment: Environment
    instrument: str
    direction: Direction
    quantity: Decimal
    idempotency_key: UUID
    market_data_fresh: bool = True

    def __post_init__(self) -> None:
        if self.quantity <= Decimal("0"):
            raise ValueError("Quantity must be positive.")
        if not self.account_id or not self.instrument:
            raise ValueError("Account and instrument are required.")

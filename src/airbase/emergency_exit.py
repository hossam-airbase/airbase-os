"""Position-aware reduce-only emergency exit controls.

This module creates validated exit requests only. Broker submission remains the
responsibility of the OMS/execution adapter, and the broker remains authoritative.
"""
from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from airbase.domain import Direction


@dataclass(frozen=True)
class EmergencyExitRequest:
    account_id: str
    environment: str
    instrument: str
    direction: Direction
    quantity: Decimal
    position_version: int
    idempotency_key: UUID
    reduce_only: bool
    reason: str


class EmergencyExitRejected(PermissionError):
    pass


class EmergencyExitPolicy:
    """Build and revalidate exits without allowing a position to be reversed."""

    def build(self, position, quantity: Decimal, *, broker_connected: bool,
              reconciliation_status: str, quote_age_seconds: float,
              max_quote_age_seconds: float, reason: str,
              idempotency_key: UUID) -> EmergencyExitRequest:
        net = Decimal(position.net_quantity)
        requested = Decimal(quantity)
        if not broker_connected:
            raise EmergencyExitRejected("BROKER_DISCONNECTED")
        if reconciliation_status != "MATCHED":
            raise EmergencyExitRejected("POSITION_RECONCILIATION_NOT_MATCHED")
        if quote_age_seconds < 0 or quote_age_seconds > max_quote_age_seconds:
            raise EmergencyExitRejected("EXIT_MARKET_DATA_STALE")
        if net == 0 or requested <= 0 or requested > abs(net):
            raise EmergencyExitRejected("EXIT_QUANTITY_EXCEEDS_OPEN_POSITION")
        if not reason or not reason.strip():
            raise EmergencyExitRejected("EXIT_REASON_REQUIRED")
        direction = Direction.SELL if net > 0 else Direction.BUY
        return EmergencyExitRequest(
            account_id=position.account_id,
            environment=position.environment,
            instrument=position.instrument,
            direction=direction,
            quantity=requested,
            position_version=position.version,
            idempotency_key=idempotency_key,
            reduce_only=True,
            reason=reason.strip()[:500],
        )

    def revalidate(self, request: EmergencyExitRequest, current_position) -> None:
        """Call immediately before dispatch using the latest local projection."""
        if not request.reduce_only:
            raise EmergencyExitRejected("EXIT_MUST_BE_REDUCE_ONLY")
        if (request.account_id != current_position.account_id
                or request.environment != current_position.environment
                or request.instrument != current_position.instrument):
            raise EmergencyExitRejected("EXIT_POSITION_SCOPE_MISMATCH")
        if request.position_version != current_position.version:
            raise EmergencyExitRejected("EXIT_POSITION_VERSION_STALE")
        net = Decimal(current_position.net_quantity)
        if net == 0:
            raise EmergencyExitRejected("POSITION_ALREADY_FLAT")
        expected = Direction.SELL if net > 0 else Direction.BUY
        if request.direction != expected or request.quantity > abs(net):
            raise EmergencyExitRejected("EXIT_WOULD_INCREASE_OR_REVERSE_POSITION")

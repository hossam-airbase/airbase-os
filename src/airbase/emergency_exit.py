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
    position_quantity: Decimal


class EmergencyExitRejected(PermissionError):
    """Permanent policy rejection; operator must create a fresh valid exit intent."""


class EmergencyExitDeferred(RuntimeError):
    """Transient safety precondition; keep the protective event retryable."""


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
        if (quote_age_seconds is None or max_quote_age_seconds is None
                or max_quote_age_seconds <= 0 or quote_age_seconds < 0
                or quote_age_seconds > max_quote_age_seconds):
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
            position_quantity=abs(net),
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
        if abs(net) != request.position_quantity:
            raise EmergencyExitRejected("EXIT_POSITION_QUANTITY_STALE")
        expected = Direction.SELL if net > 0 else Direction.BUY
        if request.direction != expected or request.quantity > abs(net):
            raise EmergencyExitRejected("EXIT_WOULD_INCREASE_OR_REVERSE_POSITION")


class EmergencyExitDispatchGuard:
    """Revalidate broker, reconciliation, quote and position immediately pre-dispatch."""

    def __init__(self, policy, position_lookup, context_lookup):
        self.policy = policy
        self.position_lookup = position_lookup
        self.context_lookup = context_lookup

    def __call__(self, payload):
        from uuid import UUID
        context = self.context_lookup(
            payload["account_id"], payload["environment"], payload["instrument"])
        if not context.get("broker_connected"):
            raise EmergencyExitDeferred("BROKER_DISCONNECTED")
        if context.get("reconciliation_status") != "MATCHED":
            raise EmergencyExitDeferred("POSITION_RECONCILIATION_NOT_MATCHED")
        age = context.get("quote_age_seconds")
        maximum = context.get("max_quote_age_seconds")
        if age is None or maximum is None or age < 0 or age > maximum:
            raise EmergencyExitDeferred("EXIT_MARKET_DATA_STALE")
        position = self.position_lookup(
            payload["account_id"], payload["environment"], payload["instrument"])
        if position is None:
            raise EmergencyExitRejected("POSITION_NOT_FOUND")
        request = EmergencyExitRequest(
            account_id=payload["account_id"], environment=payload["environment"],
            instrument=payload["instrument"], direction=Direction(payload["direction"]),
            quantity=Decimal(payload["quantity"]),
            position_version=int(payload["position_version"]),
            idempotency_key=UUID(payload["idempotency_key"]),
            reduce_only=(payload.get("reduce_only") is True), reason=payload["reason"],
            position_quantity=Decimal(payload["position_quantity"]),
        )
        self.policy.revalidate(request, position)


class EmergencyExitExecutor:
    """Create a durable protective-exit intent; never call the broker directly."""

    def __init__(self, repository, policy, position_lookup, context_lookup):
        self.repository = repository
        self.policy = policy
        self.position_lookup = position_lookup
        self.context_lookup = context_lookup

    def request_exit(self, account_id, environment, instrument, quantity,
                     reason, idempotency_key):
        position = self.position_lookup(account_id, environment, instrument)
        if position is None:
            raise EmergencyExitRejected("POSITION_NOT_FOUND")
        context = self.context_lookup(account_id, environment, instrument)
        request = self.policy.build(
            position, Decimal(quantity),
            broker_connected=bool(context.get("broker_connected")),
            reconciliation_status=context.get("reconciliation_status", "UNKNOWN"),
            quote_age_seconds=context.get("quote_age_seconds", float("inf")),
            max_quote_age_seconds=context.get("max_quote_age_seconds", 0),
            reason=reason, idempotency_key=idempotency_key,
        )
        return self.repository.create_protective_exit(request)

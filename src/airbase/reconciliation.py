"""Broker-truth reconciliation for orders with ambiguous local state."""
from dataclasses import dataclass
import logging


logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ReconciliationReport:
    inspected: int
    reconciled: int
    unresolved: int


class BrokerReconciler:
    """Read-only broker lookup followed by atomic local state reconciliation.

    A missing broker result is not proof that submission never occurred. Such
    orders remain unresolved and are never resubmitted by this component.
    """

    def __init__(self, repository, broker) -> None:
        self.repository = repository
        self.broker = broker

    def run_once(self) -> ReconciliationReport:
        rows = self.repository.unresolved_orders()
        reconciled = unresolved = 0
        for row in rows:
            try:
                ack = self.broker.find_by_client_order_id(row["order_id"])
            except Exception:
                logger.exception("Broker lookup failed during reconciliation", extra={
                    "order_id": row["order_id"],
                })
                unresolved += 1
                continue
            if ack is None or not ack.accepted:
                unresolved += 1
                continue
            if self.repository.reconcile_order(row["order_id"], ack.broker_order_id):
                reconciled += 1
            else:
                unresolved += 1
        return ReconciliationReport(len(rows), reconciled, unresolved)

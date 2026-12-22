"""Leased transactional-outbox dispatcher for simulated execution only."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

from airbase.domain import OrderStatus


@dataclass(frozen=True)
class DispatchReport:
    claimed: int
    acknowledged: int
    retried: int
    stale_lease: int


class OutboxWorker:
    """At-least-once dispatcher; durable broker idempotency closes crash windows."""

    def __init__(self, repository, broker, *, lease_seconds: int = 30,
                 max_backoff_seconds: int = 300,
                 before_ack: Callable[[dict], None] | None = None) -> None:
        self.repository = repository
        self.broker = broker
        self.lease_seconds = lease_seconds
        self.max_backoff_seconds = max_backoff_seconds
        self.before_ack = before_ack

    def run_once(self, limit: int = 20) -> DispatchReport:
        events = self.repository.claim_outbox(limit, self.lease_seconds)
        acknowledged = retried = stale = 0
        for event in events:
            try:
                if event["event_type"] != "OrderSubmissionRequested":
                    raise ValueError(f"Unsupported outbox event: {event['event_type']}")
                ack = self.broker.submit_event(event["payload"])
                if self.before_ack:
                    self.before_ack(event)  # test crash after broker commit, before ack
                self.repository.update_status(
                    event["aggregate_id"],
                    OrderStatus.ACCEPTED.value if ack.accepted
                    else OrderStatus.SUBMISSION_UNKNOWN.value,
                    ack.broker_order_id,
                )
                if self.repository.acknowledge_outbox(
                    event["event_id"], event["lock_token"]
                ):
                    acknowledged += 1
                else:
                    stale += 1
            except Exception:
                delay = min(2 ** min(int(event["attempts"]), 8),
                            self.max_backoff_seconds)
                if self.repository.retry_outbox(
                    event["event_id"], event["lock_token"], delay
                ):
                    retried += 1
                else:
                    stale += 1
        return DispatchReport(len(events), acknowledged, retried, stale)

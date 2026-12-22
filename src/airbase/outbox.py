"""Leased transactional-outbox dispatcher for simulated execution only."""
from __future__ import annotations

from dataclasses import dataclass
import logging
import time
from typing import Callable

from airbase.domain import OrderStatus

logger = logging.getLogger(__name__)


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
                logger.exception("Outbox dispatch failed", extra={\n                    "event_id": event["event_id"],\n                    "aggregate_id": event["aggregate_id"],\n                    "attempt": event["attempts"],\n                })
                delay = min(2 ** min(int(event["attempts"]), 8),
                            self.max_backoff_seconds)
                if self.repository.retry_outbox(
                    event["event_id"], event["lock_token"], delay
                ):
                    retried += 1
                else:
                    stale += 1
        report = DispatchReport(len(events), acknowledged, retried, stale)
        if events:
            logger.info("Outbox batch completed", extra={\n                "claimed": report.claimed, "acknowledged": report.acknowledged,\n                "retried": report.retried, "stale_lease": report.stale_lease,\n            })
        return report

    def run_forever(self, stop_event, *, poll_interval: float = 1.0,
                    batch_size: int = 20) -> None:
        """Supervised polling loop; stop_event is set by SIGINT/SIGTERM handler."""
        while not stop_event.is_set():
            report = self.run_once(batch_size)
            if report.claimed == 0:
                stop_event.wait(poll_interval)

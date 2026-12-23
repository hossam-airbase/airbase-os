"""Leased transactional-outbox dispatcher for simulated execution only."""
from __future__ import annotations

from dataclasses import dataclass
import logging
from typing import Callable

from airbase.domain import OrderStatus
from airbase.emergency_exit import EmergencyExitRejected
from airbase.order_lifecycle import OrderLifecycleJournal

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class DispatchReport:
    claimed: int
    acknowledged: int
    retried: int
    stale_lease: int
    dead_lettered: int
    blocked: int = 0


class OutboxWorker:
    """At-least-once dispatcher; durable broker idempotency closes crash windows."""

    def __init__(self, repository, broker, *, lease_seconds: int = 30,
                 max_backoff_seconds: int = 300, max_attempts: int = 10,
                 before_ack: Callable[[dict], None] | None = None, safety_store=None,
                 protective_exit_validator: Callable[[dict], None] | None = None) -> None:
        self.repository = repository
        self.broker = broker
        self.lifecycle_journal = OrderLifecycleJournal(repository.engine)
        # Repair a process crash after the order projection committed but before its journal event.
        self.lifecycle_journal.reconcile_all()
        self.lease_seconds = lease_seconds
        self.max_backoff_seconds = max_backoff_seconds
        self.max_attempts = max_attempts
        if lease_seconds <= 0 or max_backoff_seconds <= 0 or max_attempts <= 0:
            raise ValueError("Lease, backoff and retry limits must be positive.")
        self.before_ack = before_ack
        self.safety_store = safety_store
        self.protective_exit_validator = protective_exit_validator

    def run_once(self, limit: int = 20) -> DispatchReport:
        events = self.repository.claim_outbox(limit, self.lease_seconds)
        acknowledged = retried = stale = dead_lettered = blocked = 0
        for event in events:
            try:
                payload = event["payload"]
                event_type = event["event_type"]
                if event_type == "OrderSubmissionRequested":
                    if payload.get("environment") == "LIVE" and self.safety_store is None:
                        raise PermissionError("LIVE_ENTRY_DURABLE_SAFETY_STORE_REQUIRED")
                    if self.safety_store is not None:
                        dispatch_decision = self.safety_store.authorize_dispatch(payload)
                        if dispatch_decision != "AUTHORIZED":
                            reason = ("DURABLE_KILL_SWITCH_ACTIVE" if dispatch_decision == "BLOCKED"
                                      else "EXPOSURE_RESERVATION_EXPIRED_OR_INACTIVE"
                                      if dispatch_decision == "BLOCKED_RESERVATION"
                                      else "PRIOR_DISPATCH_AUTHORIZATION_UNCERTAIN")
                            order_status = ("SUBMISSION_BLOCKED"
                                            if dispatch_decision in ("BLOCKED", "BLOCKED_RESERVATION")
                                            else OrderStatus.SUBMISSION_UNKNOWN.value)
                            self.repository.block_entry_before_dispatch(
                                event["event_id"], event["lock_token"], event["aggregate_id"],
                                reason, status=order_status)
                            if dispatch_decision in ("BLOCKED", "BLOCKED_RESERVATION"):
                                self.safety_store.release_reservation_for_order(
                                    payload["account_id"], payload["environment"],
                                    payload["idempotency_key"])
                            blocked += 1
                            continue
                    ack = self.broker.submit_event(payload)
                elif event_type == "ProtectiveExitRequested":
                    unsupported = (
                        "PROTECTIVE_EXIT_VALIDATOR_NOT_CONFIGURED"
                        if self.protective_exit_validator is None else
                        "DURABLE_PROTECTIVE_EXIT_FENCE_REQUIRED"
                        if self.safety_store is None else
                        "BROKER_REDUCE_ONLY_EXIT_NOT_SUPPORTED"
                        if not hasattr(self.broker, "submit_reduce_only_exit") else None
                    )
                    if unsupported:
                        if self.repository.block_protective_exit_before_dispatch(
                            event["event_id"], event["lock_token"], event["aggregate_id"],
                            unsupported,
                        ):
                            blocked += 1
                        else:
                            stale += 1
                        continue

                    # A prior fence means the broker call may already have happened.
                    # Resolve by stable client reference before revalidating the position.
                    dispatch_state = self.safety_store.protective_dispatch_status(payload)
                    if dispatch_state == "UNCERTAIN":
                        found = (self.broker.find_by_client_order_id(payload["client_order_id"])
                                 if hasattr(self.broker, "find_by_client_order_id") else None)
                        if found is None:
                            if self.repository.block_protective_exit_before_dispatch(
                                event["event_id"], event["lock_token"], event["aggregate_id"],
                                "PRIOR_PROTECTIVE_DISPATCH_UNCERTAIN",
                                status="PROTECTIVE_EXIT_UNKNOWN",
                            ):
                                blocked += 1
                            else:
                                stale += 1
                            continue
                        ack = found
                    elif dispatch_state == "NEW":
                        # Entry kill switch is intentionally not consulted for exits.
                        try:
                            self.protective_exit_validator(payload)
                        except EmergencyExitRejected as exc:
                            if self.repository.block_protective_exit_before_dispatch(
                                event["event_id"], event["lock_token"], event["aggregate_id"],
                                str(exc),
                            ):
                                blocked += 1
                            else:
                                stale += 1
                            continue
                        decision = self.safety_store.authorize_protective_dispatch(payload)
                        if decision == "AUTHORIZED":
                            ack = self.broker.submit_reduce_only_exit(payload)
                        elif decision == "UNCERTAIN":
                            # Another worker fenced the same request while this worker
                            # validated it. Do not submit again; query broker truth.
                            found = (self.broker.find_by_client_order_id(payload["client_order_id"])
                                     if hasattr(self.broker, "find_by_client_order_id") else None)
                            if found is None:
                                if self.repository.block_protective_exit_before_dispatch(
                                    event["event_id"], event["lock_token"], event["aggregate_id"],
                                    "CONCURRENT_PROTECTIVE_DISPATCH_UNCERTAIN",
                                    status="PROTECTIVE_EXIT_UNKNOWN",
                                ):
                                    blocked += 1
                                else:
                                    stale += 1
                                continue
                            ack = found
                        else:
                            raise PermissionError("PROTECTIVE_EXIT_DISPATCH_NOT_AUTHORIZED")
                    else:
                        raise PermissionError("PROTECTIVE_EXIT_DISPATCH_STATE_INVALID")
                else:
                    raise ValueError(f"Unsupported outbox event: {event_type}")
                if self.before_ack:
                    self.before_ack(event)  # test crash after broker commit, before ack
                if self.repository.complete_outbox(
                    event["event_id"], event["lock_token"], event["aggregate_id"],
                    OrderStatus.ACCEPTED.value if ack.accepted
                    else OrderStatus.SUBMISSION_UNKNOWN.value,
                    ack.broker_order_id,
                ):
                    current_order = self.repository.get_order(event["aggregate_id"])
                    if current_order is not None:
                        self.lifecycle_journal.record_projection_transition(
                            current_order, source="DISPATCH",
                            event_type="BROKER_SUBMISSION_ACKNOWLEDGED",
                        )
                    acknowledged += 1
                else:
                    stale += 1
            except Exception as exc:
                logger.exception("Outbox dispatch failed", extra={
                    "event_id": event["event_id"],
                    "aggregate_id": event["aggregate_id"],
                    "attempt": event["attempts"],
                })
                delay = min(2 ** min(int(event["attempts"]), 8),
                            self.max_backoff_seconds)
                updated, dead = self.repository.retry_outbox(
                    event["event_id"], event["lock_token"], event["aggregate_id"], delay,
                    repr(exc), self.max_attempts,
                )
                if updated and dead:
                    dead_lettered += 1
                elif updated:
                    retried += 1
                else:
                    stale += 1
        report = DispatchReport(len(events), acknowledged, retried, stale, dead_lettered, blocked)
        if events:
            logger.info("Outbox batch completed", extra={
                "claimed": report.claimed, "acknowledged": report.acknowledged,
                "retried": report.retried, "stale_lease": report.stale_lease,
                "dead_lettered": report.dead_lettered, "blocked": report.blocked,
            })
        return report

    def run_forever(self, stop_event, *, poll_interval: float = 1.0,
                    batch_size: int = 20) -> None:
        """Supervised polling loop; stop_event is set by SIGINT/SIGTERM handler."""
        if poll_interval <= 0 or batch_size <= 0:
            raise ValueError("Poll interval and batch size must be positive.")
        while not stop_event.is_set():
            report = self.run_once(batch_size)
            if report.claimed == 0:
                stop_event.wait(poll_interval)

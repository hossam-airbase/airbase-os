"""Process entrypoint for the simulated-broker outbox worker."""
from __future__ import annotations

import logging
import os
import signal
from threading import Event

from airbase.broker import SimulatedBroker
from airbase.database import OrderRepository
from airbase.outbox import OutboxWorker
from airbase.reconciliation import BrokerReconciler
from airbase.safety import DurableRiskStore


def main() -> None:
    logging.basicConfig(
        level=os.getenv("AIRBASE_LOG_LEVEL", "INFO").upper(),
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    stop_event = Event()
    for signum in (signal.SIGINT, signal.SIGTERM):
        signal.signal(signum, lambda _signum, _frame: stop_event.set())

    database_url = os.getenv("AIRBASE_DATABASE_URL")
    if not database_url or database_url in ("sqlite:///:memory:", "sqlite+pysqlite:///:memory:"):
        raise RuntimeError("Set AIRBASE_DATABASE_URL to a durable database before starting the worker.")
    repository = OrderRepository(database_url)
    broker = SimulatedBroker(repository)
    reconciler = BrokerReconciler(repository, broker)
    recovery = reconciler.run_once()
    logging.getLogger(__name__).info("Startup broker reconciliation", extra={
        "inspected": recovery.inspected, "reconciled": recovery.reconciled,
        "unresolved": recovery.unresolved,
    })
    safety_store = DurableRiskStore(repository.engine)
    worker = OutboxWorker(
        repository, broker, safety_store=safety_store,
        lease_seconds=int(os.getenv("AIRBASE_OUTBOX_LEASE_SECONDS", "30")),
    )
    try:
        logging.getLogger(__name__).info("Starting simulated-broker outbox worker")
        worker.run_forever(
            stop_event,
            poll_interval=float(os.getenv("AIRBASE_OUTBOX_POLL_SECONDS", "1")),
            batch_size=int(os.getenv("AIRBASE_OUTBOX_BATCH_SIZE", "20")),
        )
    finally:
        repository.close()
        logging.getLogger(__name__).info("Stopped simulated-broker outbox worker")


if __name__ == "__main__":
    main()

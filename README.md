# Airbase OS

**An open-source, risk-first operating system for automated trading research and execution.**

Airbase is intended to combine quantitative research, reusable indicators and strategies, portfolio-level risk controls, broker connectivity, and continuous position supervision.

> **Safety notice:** Airbase is in foundational development. It is not production-ready and must not be connected to a real-money account. No strategy or system can guarantee profits or uninterrupted capital growth.

## Project principles

1. Capital preservation precedes trade frequency.
2. Strategies propose trade intents; independent risk controls authorize or reject them.
3. Order management and broker reconciliation are separate from strategy logic.
4. Expiry of permission to open new positions must not silently interrupt management of existing positions.
5. Broker state is authoritative for actual orders, fills, positions and account status.
6. AI supports research and decision-making but cannot bypass deterministic risk controls.
7. Research, backtesting and live execution must share explicit, testable semantics.

## Development status

The repository is in its foundation phase. TDP-001 Phase 2 adds SQLAlchemy persistence with a PostgreSQL production target, atomic order/outbox writes, payload-aware idempotency, and simulated-broker reconciliation. CI validates SQLite unit tests and a PostgreSQL integration path. This remains a development foundation, not a production trading system.

Production foundation under development:
- Python domain/core services; evaluate Rust only where profiling justifies it.
- PostgreSQL as the production system of record.
- Event-driven contracts and transactional outbox.
- Broker adapters behind stable interfaces.
- Isolated strategy runtime.
- Versioned indicator and strategy libraries.
- Independent risk, OMS, reconciliation and position-management domains.
- Explicit demo/live account identity and live-entry authorization.

## Contributing

We welcome research, implementation proposals, AI/quantitative ideas, tests, documentation and independent review. See [CONTRIBUTING.md](CONTRIBUTING.md).

The project will keep collaboration accessible during its foundation phase. Changes affecting capital safety, authorization, broker execution or data integrity should include tests and clear technical rationale, without unnecessary process barriers.

## Security

Never commit credentials, API tokens, personal account data or live trading records. See [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [LICENSE](LICENSE).


## Simulated outbox worker (development)

Apply PostgreSQL migrations in order before starting services:

```bash
python -m pip install -e ".[postgres]"
export AIRBASE_DATABASE_URL="postgresql+psycopg://USER:PASSWORD@HOST:5432/airbase"
airbase-outbox-worker
```

The worker requires an explicitly configured durable database; it refuses to start against an implicit in-memory database. It only dispatches to the persistent `SimulatedBroker`. It is not a Capital.com adapter and cannot place live orders.

Operational settings:
- `AIRBASE_OUTBOX_LEASE_SECONDS` (default 30)
- `AIRBASE_OUTBOX_POLL_SECONDS` (default 1)
- `AIRBASE_OUTBOX_BATCH_SIZE` (default 20)
- `AIRBASE_LOG_LEVEL` (default INFO)

Dead-lettered events are not automatically retried. Alert on them, inspect `last_error`, and run broker reconciliation before any manual redrive.


## Web application

The first Next.js frontend is under [apps/web](apps/web/README.md). It provides Firebase Google and email/password sign-in plus a risk-first workspace shell. It deliberately reports broker and API services as disconnected until the authenticated backend routes are mounted. See [WEB_FRONTEND.md](docs/WEB_FRONTEND.md).

The web app uses memory-only Firebase authentication in this initial phase. A reload requires sign-in again. The first backend integration verifies Firebase tokens at `/api/v1/identity/me` through a same-origin Next.js proxy; persistent server-managed session cookies remain a separate security-reviewed phase.
\nThe runnable Firebase identity API is started through the optional `airbase-api` entry point. It verifies identity only; account authorization, broker connectivity, risk services and execution routes remain disabled until explicitly composed and accepted. See [API deployment](docs/API_DEPLOYMENT.md).\n
# Airbase Trader Pro

**An open-source, risk-first operating system for automated trading research and execution.**

Airbase Trader Pro combines quantitative research foundations, reusable indicators and strategies, portfolio-level risk controls, broker connectivity and continuous position supervision.

> **Safety notice:** Airbase Trader Pro remains a development/DEMO acceptance system, not a production trading platform. Do not connect a real-money account or rely on it for capital management. No strategy or system can guarantee profits or uninterrupted capital growth.

## Engineering documentation

The approved [Airbase Trader Pro Engineering Documentation Package v1.0.0](docs/engineering/airbase-trader-pro/v1.0.0/README.md) is the versioned product and engineering baseline. See the [engineering documentation index](docs/engineering/README.md) and the [current repository implementation snapshot](docs/engineering/airbase-trader-pro/REPOSITORY-IMPLEMENTATION-STATUS.md) before planning implementation work.

## Product design documentation

The approved [Airbase Trader Pro UX Architecture V2](docs/design/airbase-trader-pro-v2/README.md) defines the workspace-first, chart-centred workstation model, visual system, interaction patterns, 15-screen workspace map and trading-safety contract. The [implementation roadmap](docs/design/airbase-trader-pro-v2/IMPLEMENTATION-ROADMAP.md) sequences developer adoption and records the release gates.

**Documentation approval is not production authorization.** The current repository remains DEMO-stage; keep `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false`. No LIVE trading is authorized by this documentation merge.

## Project principles

1. Capital preservation precedes trade frequency.
2. Strategies propose versioned intents; independent risk controls authorize or reject them.
3. Order management and broker reconciliation are separate from strategy logic.
4. Expiry of permission to open new positions must not silently interrupt management of existing positions.
5. Broker state is authoritative for actual orders, fills, positions and account status.
6. AI supports research and decision-making but cannot bypass deterministic risk controls.
7. Research, backtesting and execution must share explicit, testable semantics.

## Development status

TDP-001 through TDP-007A are integrated into `main`. The current foundation includes:
- PostgreSQL-backed persistence, transactional outbox, simulated-broker reconciliation and immutable lifecycle journal.
- Durable fill/position ledger, broker-truth reconciliation contracts, settlement controls and immutable correction/replay.
- Deterministic risk controls, kill-switch audit and guarded protective-exit lifecycle.
- Firebase identity verification and authenticated Next.js workspace.
- Capital.com DEMO authentication, broker account discovery, explicit account selection and broker read-back verification.

The account-selection API/UI is implemented but has **not yet completed a real broker acceptance run or hosted deployment**. The initial hosted profile is a single-instance, process-local DEMO slice; it is not a production credential vault and cannot be horizontally scaled.

## Current operating boundaries

- `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false`.
- No LIVE credential path, LIVE account activation, order submission or autonomous strategy execution is enabled by the workspace.
- No real-money account should be connected.
- DEMO account selection is not an OMS/risk authorization.
- Broker credentials and ephemeral session tokens remain process-local and are lost on restart/sleep; re-authentication is required.
- Do not run more than one API worker or replica.

See [API deployment and DEMO acceptance](docs/API_DEPLOYMENT.md), [web architecture](docs/WEB_FRONTEND.md), and the [DEMO account-selection runbook](documentation/operations/CAPITAL_DEMO_WORKSPACE_ACCOUNT_SELECTION_RUNBOOK.md).

## Engineering roadmap

1. Complete supervised DEMO account discovery and explicit account-switch acceptance.
2. Implement TDP-008 broker order/position reconciliation and operational discrepancy alerting.
3. Replace process-local broker sessions with a KMS-backed encrypted credential/session vault, distributed locking/fencing and revocation.
4. Complete risk, settlement, protective-exit and operational recovery acceptance.
5. Only after formal security, broker, regulatory and operational reviews, design any LIVE capability as a separately gated release.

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

The Next.js workspace supports Firebase Google and email/password sign-in, Capital.com DEMO authentication, complete account discovery, explicit account selection and broker-side activation read-back. It does not submit orders. See [apps/web](apps/web/README.md).

## Contributing and security

We welcome research, implementation proposals, quantitative ideas, tests, documentation and independent review. See [CONTRIBUTING.md](CONTRIBUTING.md).

Never commit credentials, API tokens, personal account data or live trading records. See [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [LICENSE](LICENSE).

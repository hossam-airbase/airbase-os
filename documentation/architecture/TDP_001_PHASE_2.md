# TDP-001 Phase 2 — Persistence, Outbox, OMS and Reconciliation

## Status

Implementation branch: `work/tdp-001-phase-2`

Execution boundary: **SimulatedBroker only.** No Capital.com adapter, live credentials, or live-order path is introduced by this phase.

## Context and assumptions

- PostgreSQL is the production system of record; SQLite is permitted for fast local/unit tests only.
- Database commit and broker submission are separate failure domains. A database transaction cannot atomically commit a remote broker order.
- Broker idempotency and client-reference lookup are assumed by the simulator. For a future real broker, both capabilities and lookup completeness must be verified against its official API contract before enabling dispatch. `VERIFY_AGAINST_BROKER_SPEC`.
- A broker timeout is ambiguous: the broker may have accepted the request even if the client did not receive the acknowledgement.

## Target command flow

```mermaid
flowchart TD
    A[Trade Intent] --> B[Deterministic Risk Gate]
    B -->|Reject| X[Reject; no persistence or broker call]
    B -->|Approve| C[DB transaction]
    C --> D[Insert order with scoped idempotency key]
    C --> E[Insert OrderSubmissionRequested outbox event]
    D --> F[Commit]
    E --> F
    F --> G[Simulated broker dispatch]
    G -->|Acknowledged| H[Persist ACCEPTED]
    G -->|Timeout or exception| I[Persist SUBMISSION_UNKNOWN]
    I --> J[Reconciliation by client order reference]
    J -->|Found| H
    J -->|Not found / unavailable| K[Keep unresolved; never blind retry]
```

## Persistence model

### orders

- `order_id`: stable internal UUID and broker client reference.
- Idempotency scope: `(account_id, environment, idempotency_key)`.
- `payload_hash`: SHA-256 of canonical order fields; same key with different payload raises `IdempotencyConflict`.
- `status`: pending, accepted, or submission unknown.
- Quantities are decimal strings in the portable SQLAlchemy layer and NUMERIC in PostgreSQL DDL; never use binary floating point for money/quantity calculations.

### outbox_events

The order row and `OrderSubmissionRequested` event are inserted in one database transaction. This prevents an accepted order intent from existing without its corresponding durable event record.

The current phase persists the outbox record and uses a synchronous simulated dispatch path. A leased, multi-worker dispatcher with PostgreSQL `FOR UPDATE SKIP LOCKED`, retry scheduling, poison-event handling, and delivery metrics remains a required follow-on before production service deployment. The outbox is not yet a claim of exactly-once remote execution.

## Idempotency and concurrency

1. Risk gate is evaluated before a new order is accepted.
2. Existing idempotency key is checked first; an exact replay returns the original order, even if platform state later changes.
3. Canonical payload hash mismatch is a hard conflict.
4. Database uniqueness is the concurrency arbiter. Application-level pre-checks are not treated as locks.
5. Broker client order reference is the stable internal order UUID. The simulator deduplicates on this reference.

## Reconciliation

- Query local orders in `SUBMISSION_PENDING` or `SUBMISSION_UNKNOWN`.
- Query broker state by the stable client order reference.
- If found, persist broker order ID and accepted state.
- If not found, retain unresolved state. Do not resubmit solely because a lookup returned no result; the lookup's completeness and consistency guarantees must be proven for a real broker.
- Reconciliation is idempotent and safe to repeat.

## Failure handling

| Failure | Required behavior |
|---|---|
| DB transaction fails | No broker call; no order accepted locally |
| Duplicate same payload | Return original order |
| Duplicate key, changed payload | Reject with conflict |
| Broker rejects | Keep non-accepted state; add explicit rejection status before live integration |
| Timeout after possible acceptance | Mark unknown; reconcile |
| Broker lookup unavailable | Remain unknown; alert; no new order |
| Process restarts | Reload unresolved orders and reconcile |
| Duplicate broker acknowledgement | Update same order; do not create another order |

## Neural-network / ML boundary

Neural networks are not part of the OMS, persistence, authorization, or deterministic risk boundary.

A future `ResearchModelService` may produce versioned, timestamped forecasts/features such as regime probabilities, volatility estimates, or calibrated return distributions. Its output contract must include model/version, feature schema, training window, inference timestamp, confidence/calibration metadata, and data-quality flags. Model output is advisory input to a strategy/risk assessment only; it cannot authorize orders, change risk limits, or call a broker.

Required ML validation before any production influence:
- walk-forward and purged time-series validation;
- leakage and survivorship-bias checks;
- calibration and stability by market regime;
- transaction-cost-aware net expectancy;
- out-of-distribution detection and stale-feature rejection;
- champion/challenger shadow evaluation;
- deterministic fallback when inference is unavailable;
- model registry, artifact hashes, reproducible training metadata, and drift monitoring.

## Security and operational controls

- Keep `AIRBASE_DATABASE_URL` and credentials outside source control; use a secret manager in deployment.
- Use TLS for remote PostgreSQL, least-privilege database roles, migration-only DDL credentials, connection pool limits, backups, and restore drills.
- Emit structured audit events with correlation/order IDs; never log passwords, API keys, or full account secrets.
- Alert on unknown submissions, reconciliation lag, outbox backlog, DB pool exhaustion, and broker disconnect.
- No live execution until broker contract tests, authorization manager, kill switch, position management, reconciliation, and operational drills pass.

## Acceptance criteria for this phase

- Order + outbox are committed atomically.
- Duplicate key + same payload returns one order.
- Duplicate key + changed payload is rejected.
- Concurrent duplicate submissions result in one simulated broker order.
- Simulated accept-then-timeout transitions to unknown, then reconciles to accepted without a second submit.
- LIVE environment remains rejected by the risk gate.
- CI is green before merge.

## Local PostgreSQL verification

Install the PostgreSQL extra and point the repository at a PostgreSQL database:

```bash
python -m pip install -e ".[postgres]"
export AIRBASE_DATABASE_URL="postgresql+psycopg://USER:PASSWORD@HOST:5432/airbase"
```

Apply `migrations/0001_tdp001_phase2_postgresql.sql` with the deployment migration process before application startup. CI provisions an isolated PostgreSQL 16 service and runs the migration/integration test. Never use the CI test credentials outside the ephemeral test service.


## Phase 2.1 — leased dispatch and durable simulator

The implementation now includes:
- An outbox lease (locked_until, lock_token, available_at) with bounded batch claims.
- PostgreSQL row claims using SELECT FOR UPDATE SKIP LOCKED; this is used specifically for queue-style multi-consumer dispatch, not as a general consistency read. <Cite refs={["turn179038search0","turn179038search3"]}/>
- Lease-token-conditional acknowledgement and retry scheduling with capped exponential backoff. Order status update and outbox acknowledgement commit in the same transaction, and only for the current lease owner.
- A persistent simulated_broker_orders table uniquely keyed by client_order_id.
- At-least-once event delivery with idempotent simulator writes. If a process dies after the simulated broker commits but before the outbox acknowledgement, the next worker attempt returns the same simulated broker order.
- The OMS now persists a risk-approved intent and returns SUBMISSION_PENDING; a separately supervised OutboxWorker performs dispatch. This makes queue ownership and broker I/O explicit.

Apply migrations in order:
1. migrations/0001_tdp001_phase2_postgresql.sql
2. migrations/0002_tdp001_durable_simulator.sql

The second migration is idempotent for the lease columns to support environments where the original Phase 2 migration already included them.

### Operational constraints

- Run one or more workers with a lease longer than the normal broker-call timeout. Lease expiry can cause concurrent redelivery; broker-side idempotency is therefore essential.
- A worker must never hold a database transaction open while calling the broker.
- Acknowledgement is conditional on the lease token so an expired worker cannot acknowledge an event claimed by a newer worker.
- Delivery is at-least-once, not exactly-once. Exactly-once across PostgreSQL and an external broker is not achievable through a local transaction; the stable client order reference and reconciliation close the duplicate-submission failure window.
- The durable simulator is only a test adapter. It does not prove any real broker's idempotency, lookup consistency or order-retention guarantees.


## Reconciliation and poison-event handling

- The outbox worker applies bounded exponential retry. After the configured attempt limit, an event is dead-lettered and the associated order remains SUBMISSION_UNKNOWN; it is not silently discarded or automatically resubmitted.
- Dead-lettered events are excluded from normal worker claims. Operational tooling must alert on their count and last_error.
- BrokerReconciler independently inspects SUBMISSION_PENDING and SUBMISSION_UNKNOWN orders using the stable client-order reference.
- If the broker confirms an order, the local order and associated outbox completion are committed atomically. If the broker cannot confirm it, the order remains unresolved; absence is not proof of non-submission.
- Reconciliation can resolve a dead-lettered event when the simulated broker confirms the order. A future real broker adapter must implement this against verified broker query semantics (`VERIFY_AGAINST_BROKER_SPEC`).

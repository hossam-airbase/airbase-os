# TDP-003 — Durable Fill Ledger, Positions and Exposure Reconciliation

## Status and boundary

Initial implementation on `work/tdp-003-position-ledger`, stacked on the validated TDP-001 Phase 2.1 branch. This is a deterministic accounting foundation using local SQLite tests and PostgreSQL migration DDL. It is not a broker adapter and does not authorize or submit orders.

## Accounting assumptions

- Position quantities are signed in the projection: BUY increases long exposure; SELL decreases it and can create a short position.
- Fill quantities and prices are positive; direction carries the sign.
- Average-cost accounting is used for the initial position projection. Realized P&L is calculated on the quantity closed:
  `closed_quantity × (fill_price − average_entry_price) × sign(previous_position)`.
- Fees are stored as positive costs; financing is signed (debit negative, credit positive).
- Currency conversion, instrument contract multipliers, FX conversion, spread valuation, taxes and broker-specific financing semantics are not guessed. These require instrument metadata and broker contract verification.
- The broker remains authoritative for actual fills, positions, account balances and margin. Local projections are reconciled observations, not broker truth.

## Data model

| Table | Purpose | Mutability |
|---|---|---|
| `fills` | Original broker execution facts, unique by account/environment/broker fill ID | Append-only; PostgreSQL mutation trigger |
| `fill_corrections` | Broker-issued VOID/REPLACE correction instructions against an original fill | Append-only; PostgreSQL mutation trigger |
| `position_events` | Idempotent fill/financing event journal | Append-only; PostgreSQL mutation trigger |
| `positions` | Average-cost position projection and version | Rebuildable projection |
| `account_snapshots` | Balance, equity, available funds and margin observations | Append-only; PostgreSQL mutation trigger |
| `broker_position_snapshot_batches` / `broker_position_snapshots` | Complete broker position observations, including an empty/flat account snapshot | Append-only; PostgreSQL mutation triggers |
| `reconciliation_runs` | Per-account reconciliation outcome | Append-only |
| `reconciliation_discrepancies` | Local-vs-broker quantity differences | Append-only in this first cut |

## Fill processing

1. Ingest fill with stable broker fill reference.
2. Enforce uniqueness within account/environment.
3. Append immutable fill and source event in one transaction.
4. Lock or initialize the position projection.
5. Apply signed quantity using average-cost accounting.
6. Update realized P&L, fees and projection version in the same transaction.
7. Duplicate delivery rolls back and does not mutate the projection.

At-least-once broker event delivery is expected. Idempotency is required; exactly-once transport is not assumed.

## Account exposure calculation

Given caller-supplied mark prices, aggregate signed exposure as `net_notional = Σ(quantity × mark)`, gross exposure as `gross_notional = Σ(abs(quantity × mark))`, and unrealized P&L as `Σ(quantity × (mark − average_entry_price))`. Missing marks fail closed instead of silently understating exposure. These are raw instrument-price notionals; contract multipliers and account-currency conversion are intentionally not inferred.

## Corrections and deterministic replay

A broker correction is represented by a new `fill_corrections` record; the original `fills` row is never edited or deleted. The correction has a broker correction reference, target fill reference, action (`VOID` or `REPLACE`), reason, event time and optional replacement execution fields. Correction references are idempotent within account/environment. A correction transaction appends the correction and its position event, then rebuilds the affected position projection from immutable fills, the effective correction for each fill, and signed financing events. Rebuilds are deterministic and increment the projection version. Duplicate correction delivery is a no-op.

Only broker-confirmed correction instructions may enter this path. A local operator's uncertainty is not grounds to void a fill. The initial model supports one effective correction per original fill; multi-stage correction chains and broker-specific correction ordering require explicit adapter contract semantics before use.

## Reconciliation and management posture

- Compare the latest supplied broker position snapshot to local non-zero positions.
- Detect broker-only, local-only and quantity mismatch cases with configurable Decimal tolerance.
- Persist reconciliation run and discrepancies.
- A mismatch produces `EXIT_ONLY`; disconnected broker or absent reconciliation produces `DEGRADED`.
- A matched account remains manageable even when new-entry authorization is false. Entry authorization is deliberately not consulted as a prerequisite for existing-position supervision.
- `PositionManager` only computes posture. It does not call a broker or submit orders.

## Known limitations and next gates

- The first projection uses average cost and assumes a single quote currency. Add instrument contract specifications, multiplier-aware P&L and account-currency conversion before portfolio exposure is used for risk limits.
- The first correction/replay implementation supports immutable VOID/REPLACE instructions. Multi-stage correction chains and deterministic broker correction ordering remain a follow-up.
- Snapshot freshness, broker pagination/completeness, partial position snapshots and stale reads must be specified by each broker adapter. `VERIFY_AGAINST_BROKER_SPEC`.
- Reconciliation currently persists quantity drift; it does not auto-correct local ledger data or flatten positions.
- Add PostgreSQL integration tests for concurrent duplicate fill ingestion, per-position row locking, restart/rebuild, stale snapshot rejection, and concurrent reconciliation.
- Add lifecycle shutdown barrier, kill-switch and independent risk limits before the Capital.com DEMO adapter.

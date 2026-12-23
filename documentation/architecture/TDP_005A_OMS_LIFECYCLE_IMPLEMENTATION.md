# TDP-005A — OMS Lifecycle Journal Implementation

**Status:** Initial implementation slice. Broker dispatch remains simulator-only; Capital.com remains read-only.

## Design
The existing orders row remains the query projection. order_lifecycle_heads stores the current aggregate version/status, and order_lifecycle_events stores immutable transition history. TDP-003 fills/corrections remain the financial source of truth; lifecycle events never infer filled quantity.

\`\`\`text
OMS -> orders + outbox -> lifecycle head (v1)
                         -> transition(expected version)
                         -> head + event + orders projection (one DB transaction)
\`\`\`

## Invariants
- Aggregate version starts at 1 and increases once per accepted transition.
- Every transition checks expected version and an explicit allowed-transition map.
- PostgreSQL row locking and a version predicate prevent concurrent lost updates.
- Head, event, and orders projection update in one transaction.
- PostgreSQL trigger rejects event UPDATE/DELETE.
- Initialization is idempotent.
- reconcile_all() repairs legacy order-row writes not yet represented in the journal, with source RECOVERY.
- No broker request occurs inside a database transaction.
- Unknown broker outcomes remain unresolved; no retry or reservation release is authorized here.

## Tests
tests/test_order_lifecycle.py covers initialization, monotonic versions, illegal transitions, stale versions, recovery, terminal-state protection, and concurrent version races. PostgreSQL CI acceptance remains pending after commit. Migration 0014_tdp005_order_lifecycle.sql is required for production schema rollout.

## Known limitations / next slice
- Initial journal seeding currently follows the existing order/outbox commit in a second idempotent transaction. A crash gap is repaired by reconcile_all(); next integrate seeding into the original transaction.
- Existing outbox/reconciliation paths still update the order projection directly. Convert them to lifecycle transitions before broker-backed dispatch.
- No Capital.com write adapter is added. Unverified broker capabilities remain VERIFY_AGAINST_BROKER_SPEC.
- LIVE execution remains disabled.

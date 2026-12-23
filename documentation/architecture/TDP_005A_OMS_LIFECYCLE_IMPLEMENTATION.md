# TDP-005A — OMS Lifecycle Journal Implementation

**Status:** Atomic initial persistence implemented; latest CI verification pending. Broker dispatch remains simulator-only; Capital.com remains read-only.

## Design
The existing orders row remains the query projection. `order_lifecycle_heads` stores the current aggregate version/status, and `order_lifecycle_events` stores immutable transition history. TDP-003 fills/corrections remain the financial source of truth; lifecycle events never infer filled quantity.

```text
single database transaction:
  orders row + outbox event + lifecycle head(v1) + ORDER_PERSISTED event
                                      |
                              broker dispatch outside tx
                                      |
                       broker ack -> projection update
                                      |
                       versioned DISPATCH journal event
```

## Invariants
- Initial order, outbox event, lifecycle head and version-1 journal event commit or roll back together.
- Aggregate version starts at 1 and increases once per accepted transition.
- Every transition checks expected version and an explicit allowed-transition map.
- PostgreSQL row locking and a version predicate prevent concurrent lost updates.
- Head, event, and orders projection update in one transaction.
- PostgreSQL trigger rejects event UPDATE/DELETE.
- Existing legacy orders can be initialized/reconciled idempotently.
- Broker requests never occur inside database transactions.
- Unknown broker outcomes remain unresolved; no blind retry or reservation release is authorized here.

## CI defect found and corrected
Runs `51224936307` and `51224944255` both failed the same integration assertion: an acknowledgement was labelled `RECOVERY` rather than `DISPATCH`. The worker had reconciled before dispatch, then used initialization to journal the changed projection. The outbox path now calls an explicit projection-transition method with `BROKER_SUBMISSION_ACKNOWLEDGED` and source `DISPATCH`. The original order/outbox/journal commit is now atomic, so that startup repair no longer handles a normal newly-submitted order.

## Tests
- `tests/test_order_lifecycle.py`: initialization, monotonic versions, illegal transitions, stale versions, recovery, terminal-state protection, concurrency.
- `tests/test_oms_lifecycle_integration.py`: intent, atomic initial journal event and simulator acknowledgement provenance.
- `tests/test_postgres_order_lifecycle.py`: PostgreSQL concurrent transitions, restart recovery, projection consistency and append-only trigger.

The corrected latest-head CI run must pass before this slice is accepted. The previous two runs are failed historical evidence and are not rewritten.

## Known limitations / next slice
- Some legacy repository mutation paths still update the order projection directly. Convert cancellation, rejection, broker reconciliation and fill-driven updates to lifecycle transitions before enabling broker-backed dispatch.
- PostgreSQL tests need continued coverage for rollback injection at each statement boundary and multiple competing initializers.
- No Capital.com write adapter is added. Unverified broker capabilities remain `VERIFY_AGAINST_BROKER_SPEC`.
- LIVE execution remains disabled.

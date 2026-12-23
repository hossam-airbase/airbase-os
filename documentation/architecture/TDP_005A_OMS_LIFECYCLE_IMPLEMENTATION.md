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

## Atomic broker lifecycle integration — follow-up implementation

The repository now routes the following broker/order mutations through the lifecycle aggregate inside the same SQL transaction as the order/outbox projection update:

- outbox acknowledgement (accepted or unknown outcome);
- entry dispatch blocked by the safety fence;
- protective-exit dispatch blocked by the protective safety fence;
- outbox retry exhaustion to an unresolved/unknown state;
- broker reconciliation to accepted;
- broker-authoritative rejection, cancellation, expiry, partial-fill and fill transitions through `OrderRepository.apply_broker_order_transition`.

The transaction boundary is important: if the lifecycle head is missing, the expected version is stale, or the transition is illegal, the order/outbox mutation rolls back too. A failure-injection integration test verifies that an acknowledgement cannot be marked published while its lifecycle transition fails. The broker order reference is persisted in that same transaction.

Protective exits retain their distinct `PROTECTIVE_EXIT_UNKNOWN` state when an outcome is ambiguous; they are not collapsed into entry `SUBMISSION_UNKNOWN`. A whole-deal protective exit remains a separate broker operation and must not be confused with an order fill.

### Broker fact ingestion contract

`apply_broker_order_transition` is the persistence boundary for authoritative broker facts. Callers must:
1. verify account and environment scope;
2. validate broker order/deal identity against the original client order;
3. deduplicate broker event/fill identifiers before applying a fact;
4. map broker-native status to a supported Airbase lifecycle status;
5. persist source event identity and a redacted evidence payload;
6. leave unknown or out-of-order facts unresolved for reconciliation rather than forcing a transition.

This method does not itself deduplicate broker fills or settle risk reservations. Fill-ledger insertion and reservation settlement must remain in their existing transactional services and require an explicit cross-aggregate orchestration design before production use.

### Remaining limitations

- `OrderRepository.update_status` remains a legacy projection-only helper used by recovery tests; production mutation paths must use lifecycle-aware methods.
- The generic broker-fact method is a persistence boundary, not a broker event consumer; no live webhook/polling consumer is wired yet.
- Reservation settlement is not triggered by order status alone. It remains fill-backed.
- CI success does not replace controlled Capital.com DEMO evidence.

## Capital.com DEMO confirmation reconciliation

`src/airbase/capital_demo_lifecycle.py` now connects the adapter's explicit confirmation read to the lifecycle-aware repository boundary. It checks the persisted Airbase order's account/environment scope before broker access and maps only:
- explicit `OPEN + ACCEPTED` with a broker deal ID → `ACCEPTED`;
- explicit broker rejection → `REJECTED_BROKER`.

Pending/incomplete confirmation, missing deal identity and multiple affected deals remain unresolved. The service never synthesizes a fill or settles a reservation. Five unit tests cover accepted, rejected, missing identity, non-terminal, scope mismatch and multiple-deal handling (the suite contains five cases; some cases test more than one response).

The actual broker session and minimum-size DEMO open/close acceptance is still pending operator-controlled execution using `documentation/operations/CAPITAL_DEMO_ACCEPTANCE_RUNBOOK.md`.

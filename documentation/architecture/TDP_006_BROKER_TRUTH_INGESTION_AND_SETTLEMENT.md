# TDP-006 — Broker Truth Ingestion and Reservation Settlement

**Status:** Design/acceptance specification; implementation exists in part.  
**Parent:** TDP-005 / PR #7, head `0dce88c165c432542c1718204205b7ae1d22f553`.  
**Environment:** DEMO acceptance first. LIVE remains disabled.

## 1. Objective

Close the gap between a broker-confirmed execution and Airbase's durable accounting/risk state without duplicating the existing fill ledger or reservation-settlement implementation.

The target is a deterministic reconciliation pipeline that:
1. obtains authenticated, account-scoped broker truth;
2. proves snapshot completeness and freshness before any settlement decision;
3. appends immutable fill facts exactly once per broker identity;
4. advances position projections deterministically;
5. settles risk reservations only after the required broker and position evidence;
6. survives duplicate, delayed, reordered and interrupted processing.

## 2. Existing implementation to preserve

The current PR #7 / inherited code already provides:
- `PositionLedgerRepository.record_fill`: immutable fill insert and position projection update in one database transaction, protected by account/environment/broker-fill uniqueness;
- `FillBackedReservationSettlement`: durable fill-backed reservation accounting;
- `BrokerTruthReconciler`: scope, freshness, completeness and normalized-field validation before applying broker truth;
- terminal-order processing and reservation consumption only after a matching position reconciliation;
- confirmed-unfilled terminal release as a distinct path;
- immutable fill corrections and deterministic projection rebuild, with the currently supported correction constraints documented in TDP-003.

Do not introduce a parallel fill table, second position projector, or alternate reservation state machine.

## 3. Target architecture

```text
Capital.com DEMO API
        |
        v
CapitalDemoTruthAdapter  -- authenticated transport, pinned DEMO host
        |
        v
BrokerAccountTruth        -- normalized, scoped, completeness-evidenced snapshot
        |
        v
BrokerTruthReconciler     -- validate entire snapshot before mutations
        |
        +----> PositionLedgerRepository
        |          | append-only fills + projection transaction
        |          +----> FillBackedReservationSettlement
        |
        +----> AccountExposureReconciler
        |          +----> MATCHED / DRIFT / INCOMPLETE
        |
        +----> OMS lifecycle projection
                   +----> terminal broker facts

Reservation consumption requires:
  terminal order evidence
  AND all known fills durably recorded
  AND a newer successful MATCHED position reconciliation.
```

The broker network call must remain outside database transactions. A broker snapshot is an observation, not permission to infer missing fills.

## 4. Invariants

### 4.1 Identity and deduplication
- Every fill identity is scoped by `(account_id, environment, broker_fill_id)`.
- Every order reference must resolve to exactly one Airbase OMS order in the same account/environment.
- A duplicate delivery must not increment position quantity, fees, realized P&L or fill count.
- A conflicting duplicate (same broker fill ID, different economic payload) is a settlement exception, not a harmless replay. Add explicit payload-equivalence detection before production settlement.
- Event/correction identity must be stable across reconnects and process restarts.

### 4.2 Snapshot admissibility
Reject before any mutation if:
- account or environment differs;
- capture timestamp is missing, future-dated or outside freshness budget;
- order, fill or position coverage is incomplete;
- pagination/cursor coverage cannot be proven;
- required broker account-currency notional is missing;
- fill references an unknown order;
- broker response contains duplicate identities or malformed quantities/prices;
- the snapshot mixes inconsistent capture windows.

A partial response must never be represented as a complete empty list.

### 4.3 Reservation lifecycle
- A fill contributes only broker-authoritative account-currency notional to reservation settlement.
- Partial fills do not release the unfilled remainder merely because the order is terminal.
- A terminal order with fills remains held until position reconciliation confirms exposure.
- A confirmed terminal order with no fills may release only when complete broker order/fill coverage proves no execution.
- Fill notional above the approved reservation, a late fill after release, contradictory terminal facts, or a fill correction after settlement must enter a non-releasable exception state and trigger operator escalation.
- Duplicate reconciliation must be safe and idempotent.

### 4.4 Database and crash boundaries
The fill insert and local position projection are already one transaction. Reservation settlement may be stored through a separate repository/transaction boundary. Therefore:
- replay must repair a crash after ledger commit but before settlement commit;
- settlement operations must be idempotent by broker fill identity;
- a crash after settlement but before reconciliation completion must not double-consume a reservation;
- no reservation may be consumed on a failed or stale reconciliation run;
- transaction rollback and process restart must preserve a single deterministic result.

Do not claim cross-table atomicity across separate database engines. Prefer one PostgreSQL transaction for tightly coupled state if repository ownership permits; otherwise document the durable replay protocol and prove it with fault injection.

## 5. Required acceptance tests

| Area | Test | Required result |
|---|---|---|
| Identity | Same fill delivered twice | One ledger row and one position effect |
| Identity | Same fill ID, altered price/quantity/order | Quarantine as conflicting broker fact |
| Scope | Cross-account or DEMO/LIVE reference | Reject; no mutations |
| Completeness | Missing page/cursor or incomplete fill coverage | Reject; reservations remain held |
| Freshness | Stale/future timestamp | Reject; no settlement |
| Ordering | Terminal order arrives before fill | Remain unresolved; later replay converges |
| Ordering | Fill arrives before terminal order | Fill recorded; reservation remains held |
| Partial fill | Partially filled then cancelled | Consume only after matched position truth; no premature release |
| No fill | Confirmed rejected/cancelled with complete coverage | Release approved reservation once |
| Crash | Kill after ledger commit before settlement | Replay settles once |
| Crash | Kill after settlement before reconciliation completion | Replay does not double-consume |
| Concurrency | Two workers ingest same fill | One economic effect |
| Concurrency | Two workers reconcile same account | Serialized or version-fenced; no stale consume |
| Correction | VOID/REPLACE after original fill | Immutable correction and deterministic replay |
| Correction | Correction semantics/chain unsupported | Quarantine; do not guess |
| Exposure | Broker/local positions differ | DRIFT; reservations remain held |
| Restart | Rebuild from immutable facts | Identical projection and settlement state |

## 6. Capital.com adapter acceptance boundary

The current Capital.com DEMO adapter is an execution adapter and confirmation bridge, not yet proof of a complete broker-truth feed.

Before connecting it to `BrokerTruthReconciler`, prove all of the following against the official broker contract and controlled DEMO observations:
- stable broker fill identifiers and their uniqueness scope;
- complete order/fill history coverage and pagination semantics;
- cursor/snapshot consistency under concurrent fills;
- mapping from broker deal/order references to Airbase client order IDs;
- partial-fill, cancel/fill race and delayed-history behavior;
- correction/void/replace semantics and ordering;
- authoritative account-currency notional and fees/financing fields;
- account and environment identity on every response;
- rate limits, session renewal and recoverability after 401/timeout;
- native close semantics and whether close transactions appear in the same truth feed.

All unverified items are `VERIFY_AGAINST_BROKER_SPEC`. If completeness cannot be proven, keep automatic reservation settlement disabled for that adapter and use a supervised reconciliation path.

## 7. Observability and incident handling

Emit structured, secret-free events/metrics:
- `broker_snapshot_age_seconds`
- `broker_snapshot_completeness`
- `broker_fill_events_seen_total`
- `broker_fill_inserted_total`
- `broker_fill_duplicate_total`
- `broker_fill_conflict_total`
- `reservation_settlement_exception_total`
- `position_reconciliation_drift_total`
- `broker_truth_reconcile_duration_seconds`
- unresolved order count and oldest unresolved age.

Alert on any settlement exception, conflicting duplicate, persistent drift, unresolved protective exit, incomplete truth window or reservation older than its operational SLA. Logs must never contain API keys, CST, X-SECURITY-TOKEN, passwords or raw authorization headers.

## 8. Release gates

- [ ] PR #7 remains the reviewed parent and its successful CI evidence is preserved.
- [ ] Runbook DEMO open/confirm/close evidence recorded by an operator; no secrets in Git.
- [ ] Adapter truth completeness contract proven, or automatic settlement remains disabled.
- [ ] Acceptance matrix above passes on PostgreSQL.
- [ ] Restart, concurrency and fault-injection evidence attached to the PR.
- [ ] Independent review of settlement state transitions and database constraints.
- [ ] LIVE remains disabled and has no routable credential/endpoint path.

## 9. Decision

Reuse the existing ledger, reconciler and settlement engine. The next code change should be narrowly scoped to proven gaps discovered by the acceptance matrix—especially conflicting duplicate payload detection, complete broker-history coverage, and fault-injection across the ledger/settlement boundary. Do not rewrite working subsystems before those tests establish a defect.

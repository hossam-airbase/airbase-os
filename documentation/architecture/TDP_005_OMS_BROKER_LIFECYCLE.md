# TDP-005 — OMS and Broker Order Lifecycle

**Status:** OMS lifecycle journal implemented; guarded Capital.com DEMO adapter added but not yet accepted for broker dispatch. LIVE disabled  
**Parent baseline:** PR #6 head `c7657b12203d190b09c61ebc0c63298a1f4addcd`  
**Branch:** `work/tdp-005-oms-broker-lifecycle`  
**Execution mode:** simulator first; Capital.com DEMO only after contract tests; LIVE disabled.

## 1. Purpose

Turn the existing risk-gated, durable order-intent path into a broker-independent order lifecycle that can safely represent submission, acknowledgement, partial execution, cancellation, rejection, ambiguity, correction and reconciliation.

The OMS must never infer execution from a transport acknowledgement. Broker-confirmed order, fill and position facts remain authoritative.

## 2. Current implementation baseline

The repository already contains:
- `OrderManagementSystem` for deterministic risk-gated intent acceptance;
- durable order persistence and transactional outbox;
- leased at-least-once outbox dispatch for the simulator;
- idempotent simulator behavior;
- immutable fill ledger and correction/replay;
- durable exposure reservations and settlement state machine;
- `BrokerTruthReconciler` requiring complete, fresh, account-scoped broker truth;
- a read-only Capital.com DEMO truth adapter.

The current Capital.com adapter deliberately does not claim complete order/fill history. It cannot safely settle reservations. The current outbox worker also requires a broker capability for protective reduce-only exits; the Capital.com adapter does not implement order submission or protective-exit dispatch.

## 3. Domain boundaries

| Bounded context | Owns | Must not own |
|---|---|---|
| Order Management | Order aggregate, client intent, lifecycle transitions, idempotency | Broker-native transport/session |
| Execution | Dispatch attempts, leases, broker acknowledgements, retry/recovery policy | Strategy decisions or risk-limit policy |
| Broker Adapter | Authentication, request mapping, capability declaration, response normalization | Airbase account grants or strategy logic |
| Financial Ledger | Immutable fills, corrections, fees, financing and position projection | Order submission |
| Risk | Entry authorization, exposure reservations, dispatch fence, protective-exit validation | Broker credential management |
| Reconciliation | Broker snapshot validation and local-vs-broker comparison | Fabricating missing broker history |
| Strategy Runtime | Producing versioned trade intents | Direct broker access or risk bypass |

## 4. Canonical order state machine

The aggregate must distinguish local intent, dispatch knowledge and broker-confirmed execution. Suggested normalized states:

| State | Meaning | Allowed next states |
|---|---|---|
| `CREATED` | Validated local intent, not yet durably accepted | `RISK_APPROVED`, `REJECTED_RISK` |
| `RISK_APPROVED` | Versioned risk decision recorded | `PERSISTED`, `REJECTED_RISK` |
| `PERSISTED` | Order and outbox event committed atomically | `SUBMISSION_PENDING` |
| `SUBMISSION_PENDING` | Dispatch is eligible | `ACKNOWLEDGED`, `SUBMISSION_UNKNOWN`, `REJECTED_BROKER` |
| `ACKNOWLEDGED` | Broker confirms an order reference; not necessarily filled | `PARTIALLY_FILLED`, `FILLED`, `CANCEL_PENDING`, `CANCELLED`, `EXPIRED`, `REJECTED_BROKER` |
| `SUBMISSION_UNKNOWN` | Request may have reached broker; outcome not proven | `ACKNOWLEDGED`, `REJECTED_BROKER`, `MANUAL_RECONCILIATION` |
| `PARTIALLY_FILLED` | One or more authoritative fills, remaining quantity open | `PARTIALLY_FILLED`, `FILLED`, `CANCEL_PENDING`, `CANCELLED_PARTIAL` |
| `CANCEL_PENDING` | Cancel requested; execution may still race | `CANCELLED`, `CANCELLED_PARTIAL`, `PARTIALLY_FILLED`, `FILLED`, `SUBMISSION_UNKNOWN` |
| `CANCELLED_PARTIAL` | Remaining quantity cancelled; prior fills remain final facts | terminal |
| `CANCELLED` | Broker confirms zero-fill cancellation | terminal |
| `FILLED` | Broker confirms terminal full execution and fill set | terminal, subject to later correction events |
| `REJECTED_RISK` | Airbase risk gate rejected before dispatch | terminal |
| `REJECTED_BROKER` | Broker authoritatively rejected the request | terminal |
| `EXPIRED` | Broker confirms order expiry | terminal |
| `MANUAL_RECONCILIATION` | Automated outcome resolution is not safe | operator workflow |

Broker corrections must not rewrite order/fill history. They append correction facts and trigger deterministic projection rebuild.

### State invariants

1. A broker acknowledgement is not a fill.
2. Filled quantity is derived from unique immutable fill facts, not an order status label.
3. Cumulative filled quantity cannot exceed accepted order quantity without entering an explicit exception state.
4. A cancellation acknowledgement does not erase fills that raced with cancellation.
5. Unknown submission/cancel outcomes are not blindly retried.
6. No state transition can change account ID, environment, instrument, direction or client idempotency identity.
7. Every transition records event ID, aggregate version, actor/service identity, correlation ID, causation ID, timestamp and source.
8. Broker-native statuses are preserved in raw redacted evidence and mapped to normalized states through a versioned mapping.

## 5. Durable data model

Required durable records (table names are proposals; align with existing migrations before implementation):

- `orders`: stable internal order ID, account/environment, instrument, direction, order type, requested quantity, limit/stop parameters, time-in-force, client idempotency key, canonical payload hash, risk decision/policy version, reservation ID, aggregate version and normalized status.
- `order_events`: append-only lifecycle event journal with unique event ID and aggregate sequence.
- `execution_attempts`: dispatch attempt ID, outbox event ID, lease token, attempt number, request fingerprint, start/end times, transport outcome and redacted broker reference.
- `broker_order_mappings`: unique mapping between Airbase order ID/client reference and broker-native order/deal references, scoped by account/environment.
- `broker_status_observations`: append-only raw-status observations and mapping-version reference.
- `fills` and `fill_corrections`: reuse TDP-003 tables; do not create a second financial source of truth.
- `order_reconciliation_runs`: snapshot watermark, source coverage, freshness, discrepancies and outcome.

Use NUMERIC/Decimal for all monetary and quantity fields. Persist quote currency, account currency, instrument contract size/multiplier, precision and valuation source/version. Avoid adding speculative fields until the broker contract is verified.

## 6. Dispatch and idempotency protocol

1. Validate caller identity, account grant and environment at the API boundary.
2. Resolve account/instrument metadata from trusted server-side state.
3. Evaluate risk against one coherent, fresh snapshot.
4. Acquire durable exposure reservation and persist risk decision.
5. Atomically persist order aggregate plus outbox event.
6. At dispatch, re-check kill switch, reservation, dispatch fence and broker capability.
7. Send using a stable client reference only if the broker contract proves idempotency or reliable lookup semantics.
8. Persist the broker acknowledgement as an observation; do not synthesize fills.
9. If timeout occurs after possible transmission, transition to `SUBMISSION_UNKNOWN`, retain the reservation, and reconcile.
10. Settle reservation only from complete broker order/fill/position truth.

**Critical limitation:** a database transaction cannot atomically commit with a remote broker. Delivery is at-least-once. Do not claim exactly-once execution.

## 7. Broker capability contract

Each adapter must declare and test capabilities explicitly:

| Capability | Required evidence before use |
|---|---|
| Session lifecycle | Login, expiry, renewal, invalidation and secret-redaction tests |
| Account identity | Broker-returned account ID and environment verification |
| Market metadata | Instrument epic, currency, contract size, min/max size, step, precision and trading status |
| Price feed | Timestamp, bid/ask, stale detection, gap detection and reconnect behavior |
| Market/limit/stop order support | Official schema plus DEMO request/response fixtures |
| Client order reference | Uniqueness scope, lookup completeness and duplicate-submission behavior |
| Order status | Native-to-normalized mapping with terminal semantics |
| Fill identity | Stable unique fill reference, quantity, price, direction, fees and event time |
| Partial fills | Cumulative and incremental semantics, race behavior and test evidence |
| Cancel/amend | Acknowledgement semantics, fill race and timeout recovery |
| Position truth | Complete account-scoped snapshot, including flat/empty state |
| Account-currency notional | Contract multiplier and FX conversion evidence |
| Protective close | Native reduce-only or exact deal-close semantics, hedging/netting behavior and ambiguity recovery |
| Rate limits | Per-endpoint quotas, retry-after behavior and bounded backoff |

An adapter that cannot prove a capability must return unsupported and fail closed. It must not infer semantics from similar endpoints.

## 8. Capital.com DEMO integration plan

### Stage 1 — Read-only truth discovery

Retain the existing `CapitalDemoTruthAdapter` as a read-only discovery adapter. Verify live DEMO responses for account identity, account type, positions, working orders, activity and transaction windows. Record redacted fixtures, timestamps, account mode and instrument metadata.

### Stage 2 — Contract gap closure

Resolve and document:
- whether a complete order and fill history can be obtained, including pagination/window limits and stable identifiers;
- whether a client order reference can be supplied and queried with completeness guarantees;
- account-currency fill notional and contract multiplier semantics;
- order state, partial-fill, cancellation and correction ordering;
- hedging/netting mode and deal-to-position mapping;
- rate limits, session renewal and retry rules.

All unresolved facts remain `VERIFY_AGAINST_BROKER_SPEC`.

### Stage 3 — DEMO order lifecycle

Only after contract review, implement a separate write-capable DEMO adapter with a hard-coded/allow-listed DEMO host. Use minimum permitted DEMO size. Test market/limit orders, rejection, partial fill, cancellation race, process restart, timeout after send and duplicate replay. Confirm each mutation through broker confirmation and subsequent order/fill/position reads.

### Stage 4 — Protective close

Do not map arbitrary reduce-only quantities to a deal-level close endpoint. If the broker only supports full-deal close, expose only that exact semantic, re-read deal identity and size immediately before dispatch, send once, then reconcile. Unknown outcomes become `PROTECTIVE_EXIT_UNKNOWN`. No blind retry.

### Stage 5 — Settlement integration

Wire only complete, fresh and internally consistent broker truth to `BrokerTruthReconciler`. Until then, keep reservations held and mark the account degraded/exit-only according to policy.

## 9. Failure-mode matrix

| Failure | Required behavior |
|---|---|
| Risk snapshot missing/stale | Reject new entry |
| Reservation store unavailable | Reject new entry |
| DB commit fails | No broker request |
| Outbox worker crashes before send | Lease expiry/recovery; no duplicate local order |
| Broker timeout after send | Unknown state; retain hold; reconcile |
| Broker lookup incomplete/unavailable | Remain unknown; alert; no blind retry |
| Duplicate acknowledgement | Idempotent observation update |
| Duplicate fill | Unique constraint/idempotent no-op |
| Fill correction | Append correction and deterministic replay |
| Partial fill then cancel | Preserve fills; cancel only remaining quantity |
| Fill exceeds reservation | Settlement exception; retain exposure hold |
| Stale/incomplete broker snapshot | No settlement; degraded posture |
| Kill switch during dispatch | Dispatch fence linearization; in-flight call remains uncertain |
| Broker lacks reduce-only semantics | Block unsafe exit type; use verified close primitive or operator escalation |
| Session expiry | Invalidate session; re-authenticate; never reuse stale tokens |

## 10. Acceptance tests

### OMS and simulator
- State-machine transition/property tests, including illegal transitions.
- Duplicate idempotency key with same payload returns same order.
- Duplicate key with changed payload is rejected.
- Concurrent identical submissions create one order and one logical outbox event.
- Crash injection before/after DB commit, outbox claim, broker send and acknowledgement persistence.
- Partial fill/cancel races preserve exact cumulative fill quantity.
- Restart recovery deterministically resolves known simulator outcomes.

### PostgreSQL
- Concurrent reservation and dispatch fencing tests using multiple independent connections.
- Concurrent duplicate submissions and fill ingestion.
- Transaction rollback at every multi-record mutation boundary.
- Lease expiry and stale lease-token acknowledgement rejection.
- Serialization/deadlock retry behavior with bounded retries.

### Capital.com DEMO
- Account/environment mismatch is rejected.
- Instrument metadata and precision are validated before sizing.
- Each supported order type is submitted at minimum permitted DEMO size.
- Broker confirmation reference and affected deal/order are checked.
- Partial fills, cancel races, rejects and session expiry are exercised.
- Ambiguous request timeout does not trigger blind resubmission.
- Close operation cannot reverse or increase exposure.
- Final broker positions and transactions reconcile to the local ledger.
- Redacted raw fixtures and test evidence are retained.

## 11. Security and operational requirements

- Broker credentials are server-side secrets only; never browser storage or repository files.
- Redact API keys, passwords, CST and X-SECURITY-TOKEN from logs, traces and exceptions.
- Separate read-only and trade-capable broker credentials if the broker supports scoped credentials.
- Use TLS, least-privilege database roles and migration-only schema credentials.
- Structured logs include trace, account scope (non-secret), order ID, event ID and adapter version.
- Metrics: outbox age/depth, unknown submissions, broker latency/errors, fill lag, reservation age, reconciliation drift, protective-exit unknowns and session renewals.
- Alert on unresolved orders, incomplete broker truth, held reservations beyond policy, repeated auth failures and kill-switch state changes.
- Run backup/restore and event-replay drills before any live pilot.

## 12. Strategy and quantitative engine boundary

The OMS accepts only normalized, versioned intents. Strategy/indicator/AI services cannot call broker adapters, mutate reservations or bypass the risk gate.

The next quant workstream should be isolated:
- immutable market-data ingestion and gap-aware bar construction;
- indicator SDK with deterministic warm-up and missing-data semantics;
- strategy interface emitting intents only;
- event-driven backtest using the same order/fee/slippage abstractions as DEMO;
- walk-forward and purged time-series validation;
- spread, commission, financing, slippage and rejected-order costs;
- paper/shadow execution and drift comparison.

Model outputs remain advisory. Deterministic risk controls remain the sole authorization boundary.

## 13. Current implementation status (2026-12-23)

- TDP-005A OMS lifecycle journal is implemented in PR #7. The initial lifecycle head/event is transactionally committed with the order and outbox row; transitions use expected aggregate versions, PostgreSQL row locking, and append-only event triggers.
- PostgreSQL acceptance has passed on commit `26709df1f21b09db69f496ba3792105e82cd47d6`: all four lifecycle-specific PostgreSQL tests executed, and the complete CI suite reported 147 tests. Runs: `51227022984` (push) and `51227030470` (pull request).
- TDP-005B adds a disabled-by-default, one-shot DEMO execution adapter and fake-transport contract tests. It is not registered with the generic at-least-once outbox and has no LIVE host/path.
- Latest adapter CI is being validated on the current branch head. Do not treat earlier lifecycle-only CI as proof that the new adapter tests pass.
- Remaining order mutation paths (cancellation, rejection, broker reconciliation and fill-driven transitions) still need to be routed through the lifecycle journal before broker-backed OMS integration.

See [CAPITAL_DEMO_EXECUTION_ADAPTER.md](CAPITAL_DEMO_EXECUTION_ADAPTER.md) for its exact scope and broker limitations.

## 14. Exit criteria

TDP-005 is complete only when:
1. OMS lifecycle state machine and event journal are implemented and tested.
2. PostgreSQL concurrency and crash-recovery suites pass.
3. Broker capability matrix is backed by official documentation and captured DEMO evidence.
4. Broker adapter supports only explicitly verified capabilities.
5. Incomplete truth never settles reservations.
6. Protective exits preserve verified broker semantics or remain blocked.
7. Reconciliation and observability are operational.
8. Security review and controlled DEMO acceptance are approved.

**LIVE execution is explicitly outside this TDP-005 scope.** It requires a separate authorization decision and independent production-readiness review.

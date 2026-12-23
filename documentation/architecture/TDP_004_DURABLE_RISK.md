# TDP-004 — Durable Risk Controls

**Status:** Durable kill switch and reservation implementation added; PostgreSQL CI pending.

## Durable kill switch
State is persisted per account and environment. Every OMS entry request reads the durable state; storage read failure blocks the entry. Changes require operator identity and a reason. This is an entry gate only: it must not suppress position supervision, protective adjustment, or emergency exits.

## Atomic exposure reservations
Reservations serialize on a stable account/environment lock row. PostgreSQL uses row-level FOR UPDATE locking before summing active reservations and inserting a hold. Every entry path must use this store. Reservations are idempotent by account/environment/client idempotency key, expire conservatively, and can be released or consumed.

## Failure semantics and gaps
- Reservation and order/outbox writes are separate transactions. A crash after reservation leaves a temporary hold until TTL; reservation occurs before order persistence, so this path fails conservatively.
- Actual fills may differ from estimated notional. Reservation-to-fill reconciliation and excess release require broker-authoritative fill lifecycle integration.
- Account-level headroom is implemented; instrument-specific, correlated portfolio and margin reservations remain future work.
- Operator authentication/authorization and immutable audit-event storage are not yet implemented. Operator identity is currently an input, not independently authenticated.
- SQLite tests do not prove PostgreSQL locking behavior. Concurrent PostgreSQL integration tests are required.
- Capital.com valuation, contract multiplier, margin, financing and execution semantics: VERIFY_AGAINST_BROKER_SPEC.


## Pre-dispatch fencing

The worker now asks the durable risk store for an account-scoped dispatch decision before invoking the broker. Kill-switch activation and dispatch authorization serialize on the same account/environment lock row. This establishes a linearization point:

- If activation commits first, the unsent entry is blocked and its still-active reservation is released.
- If dispatch authorization commits first, the request is considered in-flight. A later kill-switch activation cannot recall it.
- If the worker restarts and encounters an existing authorization fence, it does **not** resubmit. It marks the order submission-unknown and delegates resolution to broker reconciliation.
- Protective exits are a separate control path and must not be disabled by the entry kill switch.

The fence cannot cancel a broker request already in flight. A missing broker lookup is not proof of non-acceptance; the order remains unresolved.

## Fill-backed reservation settlement

Reservations are associated with the OMS order ID. FillBackedReservationSettlement records unique broker fill references and their actual notional. Partial fills move the reservation into a non-expiring PARTIALLY_FILLED state. A terminal fill moves it to SETTLED_PENDING_RECONCILIATION. The reservation remains counted against account headroom until an authoritative broker position reconciliation confirms that the fills are reflected in exposure; only then may it become CONSUMED. A broker-confirmed unfilled rejection/cancellation may release the hold. Never release a hold based only on local timeout or missing acknowledgement.

The broker fill ingestion/reconciliation orchestration must call this settlement API with authenticated broker facts. That adapter integration remains pending.

## Position-aware emergency exits

EmergencyExitPolicy produces reduce-only exit requests from a position projection. It rejects disconnected broker state, non-matched reconciliation, stale quotes, flat positions, invalid quantities, stale position versions, scope mismatches, and any request that could increase or reverse exposure. The request is a policy artifact, not a broker order; a production execution adapter must preserve reduce-only semantics at the broker boundary where supported and reconcile the resulting fill.

## Remaining production gates

- Authenticated operator authorization and append-only kill-switch audit history.
- Integration of fill settlement with the broker's actual fill stream and terminal order states.
- End-to-end emergency exit execution, broker-side reduce-only guarantees, retries and recovery tests.
- Explicit behavior for a broker that cannot enforce reduce-only orders.
- PostgreSQL concurrency tests for the dispatch lock/fence and settlement transitions.
- Capital.com order, position, price, fill and reduce-only semantics: VERIFY_AGAINST_BROKER_SPEC.


## Authenticated safety mutations and immutable audit

The legacy direct DurableRiskStore.set_kill_switch mutation entry point is disabled.
Kill-switch changes must use AuditedSafetyController with an injected
SafetyAuthorizer. The authorizer is the trust boundary and must validate the
identity provider's signed credential/session, issuer, audience, expiry,
revocation and account/environment-scoped permission. Client-supplied operator
IDs are never accepted as proof of identity.

Each activation/deactivation and its audit record commit in the same database
transaction under the account lock. The append-only audit event records action,
scope, reason, verified subject/issuer/session, timestamp, sequence, previous
hash and SHA-256 event hash. Database triggers reject UPDATE, DELETE and TRUNCATE. The
chain verifier checks sequence continuity, linkage and event hashes.

The repository currently supplies the authorizer contract and test adapters,
not a production identity-provider implementation. Production deployment must
bind the platform's authenticated session middleware and restrict the database
role so it cannot alter or truncate audit records. A database superuser can
always defeat application-level append-only controls; the trigger and hash
chain are tamper-evident controls, not a substitute for privilege separation
or external audit export.

## Broker-authoritative reconciliation contract

BrokerTruthReconciler accepts only a fresh, timezone-aware, scope-matched
snapshot whose orders, fills and positions are explicitly marked complete.
The adapter must normalize broker-native order states and client-order
references, and supply fill notional in account currency. Quantity multiplied
by price is not assumed to be account-currency notional (contract multipliers,
FX conversion and quote currencies differ).

All snapshot records are prevalidated before local mutation. Fill ingestion is
idempotent and replayed into reservation settlement independently of ledger
insert status, closing the cross-store crash window. A terminal order with no
fills releases its reservation only when the complete broker fill snapshot
confirms zero fills. Filled orders move to settlement-pending and are consumed
only after the broker position snapshot matches the local position projection.
Position drift, incomplete/stale snapshots, missing fill references and
over-reservation exceptions retain the exposure hold.

Actual cumulative fill notional above the approved reservation enters
SETTLEMENT_EXCEPTION; it remains in account headroom and requires explicit
risk/operator resolution. It is never automatically consumed or released.

The adapter must provide a coherent broker snapshot (or a broker-supported
cursor/snapshot boundary). This contract is not yet a Capital.com adapter.
Broker pagination, fill correction semantics, order status mapping, account
currency, contract size and snapshot consistency remain
VERIFY_AGAINST_BROKER_SPEC.

## Emergency-exit execution path

EmergencyExitExecutor creates a durable ProtectiveExitRequested outbox
event; it does not call the broker. Immediately before dispatch,
EmergencyExitDispatchGuard rechecks broker connectivity, matched position
reconciliation, quote freshness, account/instrument scope, position version,
position quantity, direction and reduce-only semantics.

The outbox worker treats protective exits as a separate event class. Entry
kill-switch and new-entry authorization gates do not suppress protective exits.
A stale position/version or invalid reduce-only request is marked
PROTECTIVE_EXIT_BLOCKED and requires a fresh intent; transient broker,
reconciliation or quote failures remain retryable. The simulated broker rejects
an exit whose direction or quantity could increase/reverse exposure.

This validates the internal DEMO/simulator path only. A real broker adapter must
prove broker-native reduce-only/close-position behavior, including partial fills,
hedging/netting mode, market closure, price gaps, rejected exits and ambiguous
acknowledgements. If the broker cannot guarantee reduce-only semantics, Airbase
must use an adapter-specific close-position primitive or remain EXIT_ONLY and
require operator intervention. A submitted exit is not a closed position;
broker fill and position reconciliation remain authoritative.

## New migrations

- 0008: authenticated safety audit history with database-level UPDATE/DELETE/TRUNCATE guard.
- 0009: durable order-kind classification for protective exits.
- 0010: account-scoped protective-exit dispatch fence and ambiguous-ack recovery.
- Migration 0006 widens reservation status storage to support long settlement
  states and includes SETTLEMENT_EXCEPTION.


### Protective dispatch crash recovery

Protective exits have a separate account-scoped, durable one-way dispatch fence.
It does not consult the entry kill switch. The worker validates the current
position before writing the fence, then submits the reduce-only request. On a
restart with an existing fence, it queries the broker by stable client-order
reference instead of rerunning stale-position validation or blindly resubmitting.
A found broker order is acknowledged locally. If the broker cannot establish
whether the order exists, Airbase records PROTECTIVE_EXIT_UNKNOWN and hands the
order to broker reconciliation; it does not issue a second exit.

A crash after writing the fence but before sending the broker request can leave
an unresolved protective exit even if the broker never received it. This is a
deliberate fail-closed trade-off: automatic retry is permitted only when a
broker adapter has verified idempotent client-order semantics. Otherwise,
operator reconciliation is required.

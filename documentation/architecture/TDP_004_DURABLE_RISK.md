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

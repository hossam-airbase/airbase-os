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

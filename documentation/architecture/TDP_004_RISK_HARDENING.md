# TDP-004 — Risk and Execution Safety Hardening

**Status:** Initial implementation in progress. Demo/test fixtures only; no live broker execution.

## Scope

TDP-004 adds deterministic pre-trade gates at the OMS boundary. Strategies continue to emit intents only. Risk approval is a prerequisite to persisting an order and producing an outbox event.

## Controls implemented

- Kill switch and trading-halt gates.
- Broker connectivity and clean-reconciliation gates.
- Maximum open positions and order notional.
- Account and instrument exposure fractions against account equity.
- Daily realized-loss and peak-to-current drawdown limits.
- Spread and market-data-age ceilings.
- Versioned policy and snapshot identifiers attached to each risk decision.
- Fail-closed behavior when telemetry required by an enabled limit is missing.
- OMS-injected risk-context provider; no broker or database calls are introduced into the strategy layer.

## Safety semantics

1. These controls authorize **new entries only**. They must not disable position supervision, risk-reducing orders, or emergency exits.
2. A kill switch blocks new entries. Existing positions require a separate management/exit policy and must remain observable.
3. Reconciliation drift, broker disconnect, or stale/missing required telemetry blocks new entries.
4. A decision is based on one coherent, account-scoped snapshot. The provider must enforce snapshot freshness and account identity.
5. The order is not guaranteed to remain within exposure limits between evaluation and broker fill. Production must add reservation/atomic exposure accounting and revalidate immediately before dispatch.
6. Prices, contract multipliers, margin calculations, financing, market sessions, and broker-specific execution semantics require instrument/broker adapters and contract verification. Capital.com details remain `VERIFY_AGAINST_BROKER_SPEC`.

## Known gaps before production

- Durable kill-switch state, authorization and operator audit trail.
- Atomic risk reservations to close concurrent-entry TOCTOU races.
- Position-aware reduce-only/close semantics and safe exit path.
- Independent execution circuit breaker and broker rate-limit handling.
- Shutdown barrier and watchdog supervision.
- Broker-side stop/guaranteed-stop semantics must be verified; do not assume local protection survives Airbase outage.

## Validation strategy

Unit tests cover each deterministic rejection and missing-telemetry path. PostgreSQL concurrency tests must prove risk reservations cannot be oversubscribed by simultaneous intents. Fault injection must cover broker disconnect, delayed fills, partial fills, reconciliation drift, process restart, and kill-switch activation during dispatch.

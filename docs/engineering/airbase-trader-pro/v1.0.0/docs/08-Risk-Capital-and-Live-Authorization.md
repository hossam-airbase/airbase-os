# 8. Risk, Capital and Live Authorization

## 8.1 Risk authority is independent

Risk controls are deterministic, non-bypassable and separate from strategy/AI authority. AI and strategy components can propose, but only risk and authorization services can grant permission to proceed. Any missing, stale, invalid, contradictory or unbounded critical input results in a block or a predefined safe management posture.

## 8.2 Four-level risk hierarchy

1. **Platform/System:** global trading state, max daily loss, max drawdown, data/broker health, emergency halt, deployment version and global kill switch.
2. **Portfolio/Account:** aggregate exposure, leverage/margin, concentration, correlated risk, currency buckets, instrument/session caps and cross-strategy capacity.
3. **Strategy/Mission:** allocated risk budget, max concurrent positions, instrument universe, strategy drawdown, cooldowns and strategy circuit breaker.
4. **Trade/Order:** quantity, direction, entry/stop/target, spread, slippage, size increments, margin, order validity, loss-at-risk and execution constraints.

Upper-level restrictions dominate. Risk reduction may be allowed during a lockout if the broker supports it and a safe exit path is available; new exposure is not.

## 8.3 Position sizing framework

Let:

- `E` = current account equity (broker-confirmed)
- `r` = approved risk fraction for the trade
- `H_daily` = remaining daily loss headroom
- `H_strategy` = remaining strategy allocation headroom
- `H_portfolio` = remaining portfolio risk headroom
- `D_stop` = adverse price distance from planned entry to stop
- `V_contract` = broker-confirmed cash P&L per one price unit per one contract/lot, including required currency conversion

Then the permitted monetary risk budget is:

`R_budget = min(E × r, H_daily, H_strategy, H_portfolio)`

A preliminary size is:

`q_raw = R_budget / (D_stop × V_contract)`

Final executable size is rounded **down** to the broker deal-size increment and capped by minimum/maximum, margin, leverage, concentration and exposure constraints:

`q = floor_to_step(min(q_raw, q_margin_cap, q_exposure_cap, q_instrument_max))`.

The formula is conceptual and must be implemented with the broker's precise contract/lot economics, quote currency conversion, tick/point value and CFD product rules. If the actual loss-at-stop cannot be calculated, reject. Never round size up to meet a broker minimum if it would exceed risk.

## 8.4 Other risk constraints

- Daily loss and total drawdown lockouts.
- Maximum notional/gross/net exposure.
- Per-instrument and correlated-instrument concentration.
- Margin utilization and free-margin buffer.
- Maximum spread and slippage thresholds.
- Trading frequency restrictions, order-rate ceilings, cooldowns and repeated-rejection circuit breakers.
- Execution-quality thresholds by instrument/session, including excessive latency and slippage stop conditions.
- Maximum open positions and pending orders.
- Maximum strategy contribution / risk correlation.
- Event/news blackout and market-open/close restrictions where policy requires.
- Maximum holding time or session boundary where strategy mandate requires.
- Stale quote and data-gap block.
- Price collars and invalid stop-distance rejection.
- Duplicate-intent and duplicate-order protection.
- Operational health circuit breakers.

Numerical thresholds must be configured and owner-approved; source documents do not authorize arbitrary numeric defaults. Use conservative startup defaults only when explicitly approved and validated against account/instrument constraints.

## 8.5 Atomic risk reservations

Concurrent strategies must not spend the same capacity. Before a broker write:

1. Canonicalize the full trade plan (account, environment, instrument, side, size, stop, policy and strategy refs).
2. Calculate a stable SHA-256 plan hash.
3. In one serializable/atomic transaction, check all four risk levels and reserve the required capacity.
4. Record reservation ID, plan hash, amount, limits snapshot, creation time and short expiry.
5. Broker submission is allowed only with that reservation.
6. On fill, commit actual exposure; on partial fill, commit filled portion and retain/recalculate the remainder; on rejection/cancel/expiry, release unused amount.
7. Reconcile reservation state with broker state after uncertain outcomes.

Unique constraints/locking must prevent two workers from reserving the same remaining headroom. Redis-only locking is not sufficient as the durable source of truth.

## 8.6 Kill switches and circuit breakers

- **Global/platform kill:** block all new entries; optionally cancel working orders and initiate flattening only under a separate explicit emergency policy.
- **Portfolio/account kill:** disable new exposure for selected account/portfolio.
- **Strategy kill:** halt one strategy while leaving healthy strategies/positions unaffected where safe.
- **Trade kill:** stop actions for one mission/position and escalate to operator.
- **Operational circuit breakers:** data stale, broker session down, event lag, reconciliation drift, repeated rejects, excessive latency, DB unhealthy, clock skew or risk-budget mismatch.

The kill command itself must be durable, idempotent, observable and tested. It must not depend on an AI service or a frontend-only control.

## 8.7 Live account authorization

Credentials, session connectivity and live execution permission are separate facts. A LIVE account must be explicitly verified from broker-returned metadata and bound to an operator-selected account reference.

Authorization workflow:

1. User securely adds credentials.
2. Backend authenticates and reads broker account list.
3. Operator selects the intended account.
4. Backend re-fetches and verifies exact account/environment.
5. UI displays unmistakable LIVE / REAL-MONEY warning, account identity (masked), currency and relevant account facts.
6. User performs explicit step-up confirmation (e.g. re-authentication/MFA plus typed confirmation phrase) after viewing the risk summary.
7. Authorization record binds operator, account, environment=LIVE, allowed mode, strategy hashes/versions, instrument scope, risk limits, granted capabilities, created/expiry time and revocation status.
8. Runtime verifies the authorization server-side on every live write and records a decision.

Credentials never authorize trades by themselves. An account name displayed by the client is not authoritative evidence.

## 8.8 Authorization lifetime and revocation

Authorization expiry/revocation blocks **new entries** and new exposure. Existing positions must remain visible and subject to position management, broker-side protection verification and risk-reducing actions allowed by policy. Expiry must not abandon an open position silently. Separate `new_entry_authority` from `existing_position_management_authority`.

Revocation is immediate for future writes, but an in-flight/unknown broker action must be reconciled. Owner must be able to revoke global, account, strategy or mission scopes.

## 8.9 Fail-closed matrix

| Condition | New entry | Existing position action |
|---|---|---|
| Invalid/stale quote | Block | No price-sensitive increase; use approved safe fallback |
| Risk service unavailable | Block | Permit only independently validated risk-reducing path if policy defines it |
| AI provider unavailable | Unaffected by AI; deterministic path continues | Deterministic ITME continues |
| Live authorization missing/expired | Block | Continue separately authorized management / reduce-risk actions |
| Broker order outcome unknown | Block related duplicate and new correlated exposure | Reconcile; do not blind retry |
| Reconciliation mismatch | Block | Continue only safe read/reduce path under incident procedure |
| Global kill | Block | Cancel/flatten only as explicitly configured and verified |
| FULL_OFFLINE | Block | ITME stopped unless manage-only/handoff selected |

## 8.10 Risk ownership and release

Risk thresholds, daily reset/timezone, drawdown measurement basis, correlation model, exposure netting, margin buffers, stop policy, kill behavior and emergency flatten policy require owner approval and signed versioned configuration. No trading activation until all values are explicit and tested.

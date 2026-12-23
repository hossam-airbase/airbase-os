# 9. Order Execution and Reconciliation

## 9.1 Execution invariants

- Persist order intent before any external broker write.
- Every order is bound to one account/environment, mission, strategy version, canonical plan hash, risk decision, reservation and idempotency key.
- Only the execution domain holds order-write credentials.
- No blind retries after an uncertain broker response.
- Broker-confirmed state is authoritative; internal state is a projection.
- All state transitions and external responses are recorded in the Black Box/audit journal.

## 9.2 Canonical order model

Minimum order fields: `order_id`, `client_order_id`, `idempotency_key`, `account_id`, `environment`, `mission_id`, `strategy_id/version/hash`, `instrument_id`, `broker_epic`, `side`, `order_type`, `time_in_force`, `requested_quantity`, `filled_quantity`, `remaining_quantity`, `limit_price`, `stop_price`, `stop_loss`, `take_profit`, `quote_reference`, `plan_hash`, `risk_decision_id`, `reservation_id`, `broker_order_reference`, `status`, `created_at`, `updated_at`, and `version`.

Store monetary/price/quantity fields as exact decimals with explicit currency/precision. Do not use binary floating-point for money or broker quantity serialization.

## 9.3 Order state machine

Proposed normalized lifecycle:

`INTENT_CREATED → RISK_APPROVED → RESERVED → SUBMISSION_PENDING → ACKNOWLEDGED → WORKING → PARTIALLY_FILLED → FILLED`

Alternate terminal/exception states: `REJECTED`, `CANCEL_PENDING`, `CANCELLED`, `EXPIRED`, `AMEND_PENDING`, `UNKNOWN`, `RECONCILIATION_REQUIRED`, `FAILED_LOCAL`, `CLOSED`.

The broker may use different states. Adapter maps only when semantics match. Preserve raw broker status and payload.

`UNKNOWN` is mandatory when request delivery or response outcome cannot be established. It is not a generic failure, and it is not permission to submit again.

## 9.4 Submission workflow

1. Validate current account binding, mode, authorization and capability profile.
2. Validate canonical plan and fresh bid/ask quote.
3. Run all risk gates and atomic reservation.
4. Persist order intent, plan hash, reservation and idempotency key in a transaction.
5. Commit outbox event and dispatch submission exactly once per idempotency identity from the OMS perspective.
6. Send broker command through EMS.
7. Persist raw response and normalized status.
8. Fetch authoritative broker order/deal/position state when response lacks final details.
9. Commit fill/remaining risk and release unused reservation.
10. Update position projection and start ITME when the broker confirms exposure.

## 9.5 Idempotency

Use unique DB constraints on idempotency key and client order ID. Repeated internal command requests return the original order record/status. Broker-side idempotency support, if any, must be verified. Do not assume the provider will deduplicate client keys.

For submission timeout: mark `UNKNOWN`, stop duplicate submit, query broker by client reference/order/deal/account/time window where supported, compare open orders and deals, then resolve. If broker lookup is incomplete, keep UNKNOWN and escalate. Never assume “timeout” means “not accepted.”

## 9.6 Amend/cancel semantics

Amendment is a stateful command, not an in-place overwrite. Store prior version, target values, reason, risk impact, expected broker response and outcome. Cancel can race with fill; reconcile actual result before releasing exposure or reservation. A canceled order may have partial fills and an active position.

## 9.7 Partial fills and position accounting

- Track every fill/deal as a separate immutable execution record.
- Compute weighted-average price from exact fill quantities/prices.
- Update filled and remaining quantity on each fill event.
- Allocate commission/fees/funding per defined accounting policy.
- Reserve and commit exposure based on filled quantity only; retain/release remaining amount appropriately.
- Start/adjust ITME for actual filled exposure; do not wait for full requested quantity.
- Handle broker position netting/hedging model as a capability, not an assumption.

## 9.8 Execution quality

Record decision quote, submission quote, broker acknowledgement time, fill time, average fill, spread, slippage, fees, funding, rejected reason, latency per stage and execution policy. Report implementation shortfall where the reference price is well-defined. SOR is not a real capability until multiple executable venues/brokers and route semantics exist.

## 9.9 Reconciliation

Scheduled and event-triggered reconciliation should retrieve broker accounts, working orders, deals, positions, balance/equity/margin and relevant preferences. Compare to internal state with deterministic normalization. Differences are classified:

- missing local order / external broker order;
- missing broker order / stale local order;
- quantity mismatch / partial fill not applied;
- position missing or unexpected;
- account balance/equity/margin drift;
- protection/stop mismatch;
- environment/account binding mismatch.

Do not silently mutate records to “make them match.” Append a reconciliation case with both snapshots and a resolution event. Unexplained exposure discrepancy blocks new entries and triggers alert/escalation.

## 9.10 External/manual broker activity

If operator trades manually on the broker platform, the adapter must detect and reconcile the activity. Decide whether unmanaged/external positions are monitored, protected, or blocked from automatic management; this policy is pending owner approval. Never assume the internal system is the only actor in the account.

## 9.11 Execution test matrix

Use DEMO to test accepted/rejected orders, partial fills, canceled orders racing fills, amend rejection, session expiry, network timeout after send, duplicate event delivery, broker restart, account mode changes, position manual closure and restart with open exposure. Include fault injection at each point between durable intent and broker confirmation.

# 7. Intelligent Trade Management Engine (ITME)

## 7.1 Mission

ITME manages every authorized position from pre-trade assessment through final closure, reconciliation and debrief. It is not a trailing-stop script. It continuously evaluates whether the thesis remains valid, whether risk/protection should change, whether profit should be secured, whether exposure should be reduced, and whether an early exit is required.

## 7.2 Authority model

ITME may recommend and, within a signed deterministic policy, request protective amendments, partial closes or full exits. It cannot exceed risk ceilings or bypass the risk gate. AI may contribute a structured advisory assessment, but cannot submit a broker order or change a protection policy. The risk/execution layer validates every action against current broker state and capabilities.

## 7.3 Position lifecycle

`PLANNED → AUTHORIZED → ORDER_PENDING → OPEN → PROTECTION_PENDING → PROTECTED → MANAGING → REDUCING/PARTIAL_EXIT → EXIT_PENDING → CLOSED → RECONCILED → DEBRIEFED`.

Exception states include `ENTRY_UNKNOWN`, `EXIT_UNKNOWN`, `UNPROTECTED`, `RECONCILIATION_REQUIRED`, `DEGRADED_MANAGEMENT` and `EMERGENCY`. State names must be finalized with the OMS/position schema and mapped to broker events.

## 7.4 Pre-trade intelligence

Before new exposure:

- validate current bid/ask, spread, age and market state;
- evaluate the opportunity and compatible strategy;
- assess regime, volatility, liquidity and event risk;
- verify instrument precision, contract value, min/max size, margin and trading hours;
- calculate risk budget and size from the actual stop distance and contract economics;
- determine expected return net of costs and risk-to-reward evolution;
- verify account, mode, mission and strategy authorization;
- request risk approval and atomic reservation;
- set planned invalidation and management policies.

## 7.5 Active position supervision

For each position, maintain:

- immutable entry thesis and evidence references;
- strategy/version and mission;
- original and current stop/target policy;
- broker position/deal/order references;
- entry fills, partial fills and weighted average price;
- realized/unrealized P&L, financing and transaction cost attribution;
- favorable/adverse excursion, R-multiple and exposure;
- current market data freshness and last management timestamp;
- current regime and indicator versions;
- protection status and broker confirmation;
- next evaluation deadline and last decision/reason.

Supervision evaluates thesis validity, price structure, momentum, volatility shifts, liquidity/spread, support/resistance, time-in-trade, portfolio exposure, competing opportunities and execution feasibility. Data that is stale or internally inconsistent cannot authorize an unsafe change.

## 7.6 Management actions

- `HOLD`: retain current protection and monitor.
- `LOCK_BREAKEVEN`: propose moving stop to entry or a cost-adjusted break-even threshold only if broker stop rules permit.
- `TRAIL_STOP`: tighten protection using a versioned deterministic rule; never widen risk beyond approved policy.
- `PARTIAL_SECURE`: reduce part of the position in valid deal-size increments.
- `EXIT_PROTECT_GAINS`: close or reduce to protect accrued profit under an explicit rule.
- `EXIT_INVALIDATION`: close when original thesis or defined invalidation is triggered.
- `EXIT_RISK`: close/reduce due to system/portfolio/strategy risk event.
- `NO_NEW_ENTRIES`: suspend entries while maintaining existing position management.

Every action is a typed command/proposal and must include reason code, evidence, preconditions, expected risk effect and required broker capability.

## 7.7 Position health model

A health score may help rank attention but must not replace hard rules. Candidate dimensions: thesis validity, trend/momentum, volatility, liquidity/spread, time decay, drawdown from peak, distance to stop, regime stability, portfolio concentration and execution feasibility. Score components and weights must be transparent, versioned and evaluated. Hard risk-limit or invalidation events override the score.

## 7.8 Decision cadence

Re-evaluation can be triggered by quote/bar events, order/fill events, risk events, timer intervals or material regime changes. Do not run uncontrolled infinite loops. Use event-driven triggers plus bounded periodic safety checks. Cadence is selected by timeframe and measured latency; no generic frequency is assumed.

## 7.9 Protective amendment workflow

1. Read latest broker-confirmed position and quote.
2. Validate freshness and instrument dealing rules.
3. Build canonical proposed protection amendment.
4. Evaluate whether the action is monotonic in risk (tightening/reducing) or changes exposure.
5. Apply deterministic policy checks and portfolio risk checks.
6. Persist command, reason, plan hash and idempotency key.
7. Submit through OMS/EMS if authorized.
8. Await broker acknowledgement and re-read resulting position/protection.
9. Only then mark protection as broker-confirmed; otherwise maintain `PROTECTION_PENDING/UNKNOWN` and escalate.

If the broker rejects a tighter stop or market conditions make the required protection invalid, do not assume the requested protection exists. Trigger the configured fallback (e.g. reduce/close, alert, or halt new entries) under explicit policy.

## 7.10 Partial close and profit management

Partial closure is permitted only if broker supports it and size remains valid after rounding to the instrument's deal increment. Update realized P&L, remaining quantity, average price, margin, stop allocation and reservation proportionally. Confirm all values from the broker. Repeated partial close commands must be idempotent and bounded to avoid duplicate execution.

## 7.11 Failure behavior

- Stale quote: block new entry and unsafe price-sensitive amendments; keep last broker-confirmed protection status; request fresh data.
- Broker disconnect: prevent order retries; mark uncertain actions UNKNOWN; alert and reconcile after reconnect.
- ITME crash: persist state/events; on restart reconcile actual broker positions before managing them.
- AI provider down: continue deterministic management without AI; no management permission depends on an LLM.
- Data/DB unavailable: fail closed for new entries; execute only pre-approved local emergency policy if its persistence and broker path are safe; otherwise alert and protect through broker-supported orders.
- Full OFFLINE: clearly state that active ITME supervision has stopped unless a separate managed handoff is active.

## 7.12 Performance and audit

Every ITME decision stores input snapshot reference/hash, position state version, policy/version, outputs, action, reason code, expected risk effect, approver (if any), OMS command ID and broker confirmation. Use deterministic replay to reconstruct why a HOLD/LOCK/TRAIL/PARTIAL/EXIT action was selected.

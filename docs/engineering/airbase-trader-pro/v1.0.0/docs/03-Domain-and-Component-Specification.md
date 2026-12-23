# 3. Domain and Component Specification

## 3.1 Domain ownership and bounded contexts

Each bounded context owns its state and publishes events/contracts. Cross-context writes must go through the owning application service. A shared database in the first deployment does not permit arbitrary cross-domain table writes.

| Domain | Core components | Owns |
|---|---|---|
| Command & Control | Command Center API, Mission Control, Fleet Orchestrator, Capital Allocator, Policy/Authorization, Config Registry | Missions, fleet commands, policy versions, operator approvals |
| Intelligence & Surveillance | Broker feed ingestion, market data normalizer, instrument master, quality monitor, regime/volatility/liquidity/correlation/event intelligence, opportunity detector | Market observations, canonical features, intelligence assessments |
| Fleet & Strategy Operations | Strategy/indicator registries, runtime supervisor, agent registry, sandbox coordinator, Trade Intent Gateway, promotion governance | Strategy definitions/versions, runtime state, proposals, test/promotion evidence |
| Execution & Engagement | Broker abstraction, Capital.com adapter, OMS, EMS, order router, deal/position projection, reconciliation | Order commands/states, execution reports, broker session refs, reconciled projections |
| Defense & Risk | Platform/system risk, portfolio risk, strategy risk, trade/order checks, reservations, kill switches, circuit breakers, ITME safety policy | Risk policies, risk decisions, reservation ledger, defensive state |
| Base Operations & Infrastructure | Identity, secrets, deployment, event bus, outbox/inbox, telemetry, configuration, backups | Operational readiness, security evidence, transport metadata, health |
| Mission Analysis & Learning | Backtest, replay, walk-forward, cost model, attribution, model eval, mission debrief | Research runs, evaluation evidence, attribution and governed promotion recommendations |

## 3.2 Command & Control

**Trading Command Center:** consolidated account, mission, position, strategy, risk, market and system status. The UI displays read models and issues commands; it does not itself decide risk or write broker orders.

**Mission Control:** creates, authorizes, activates, suspends and terminates a mission. Mission fields include mission ID, account, instrument universe, strategy/version, objective, risk budget, operating mode, expiry, entry and exit constraints, operator/automation authority and evidence links.

**Fleet Orchestrator:** starts/stops strategy instances, tracks health and allocates permitted resource budgets. Strategy restarts must not lose open-order or position linkage.

**Capital Allocator:** manages risk capacity and portfolio exposure allocations. It does not equate free cash with available trading risk.

**Policy & Authorization:** validates actor, environment, account, mode, scope, expiry and capability. Live authorization is separate from API key presence.

## 3.3 Intelligence & Surveillance

**Market Data Engine:** ingests provider streams and historical data, timestamps, normalizes and quality-checks observations.

**Market Intelligence Engine:** combines deterministic features, event information and bounded model interpretation. Each assessment identifies source data, as-of time, confidence, assumptions and expiry.

**Regime Detection:** initial regime labels may include strong/weak bullish or bearish trend, sideways consolidation, high-volatility expansion, low-volatility compression, news-driven and unstable/abnormal conditions. Classifiers must be evaluated by instrument and time horizon; regime output is not a standalone entry signal.

**Opportunity Detection:** produces ranked candidate records with reasons, invalidation, risk estimate and freshness expiry. No implicit order permission.

## 3.4 Fleet & Strategy Operations

The fleet is a governed catalog of versioned strategies and their running instances. A strategy contract includes metadata, parameters, data requirements, warm-up, supported instruments/timeframes, state schema, event handling, proposal generation and deterministic evaluation hooks.

Strategy runtimes are isolated and resource-bounded. They have no broker secrets, unrestricted network, direct database write, direct OMS client or ability to change policies. They communicate only via the Strategy SDK and Trade Intent Gateway.

The strategy lifecycle uses a controlled promotion process: author → validate → unit/property test → backtest → walk-forward → robustness/cost analysis → simulation → paper → demo → owner-approved live promotion. Exact 16-state labels require approval; document 04 provides a proposed set, not a claim that all states are already coded.

## 3.5 Execution & Engagement

OMS owns durable order intent and order-state transitions. EMS owns execution interaction, submission, amend/cancel policy and broker response handling. Broker adapters normalize provider-specific behavior but preserve raw provider payloads for diagnostics and audit where permissible. Reconciliation compares broker account/working-order/deal/position state to internal projections.

A Smart Order Router is a future abstraction for broker routing decisions; the initial system has one supported broker. Do not imply venue aggregation or best-execution routing capabilities not exposed by the CFD broker API.

## 3.6 Defense & Risk Management

Risk authority is layered and cumulative:

1. **Platform/system:** global trading availability, max loss/drawdown, connectivity/data health, emergency lockout.
2. **Portfolio/account:** gross/net exposure, correlated exposure, margin usage, concentration, currency and session risk.
3. **Strategy/mission:** budget, max concurrent trades, instrument whitelist, drawdown/circuit breaker, strategy-specific controls.
4. **Trade/order:** sizing, stop distance, min/max size, price validity, margin, slippage tolerance, loss-at-risk and execution constraints.

Lower layers cannot override upper-layer restrictions. The risk engine must return a machine-readable decision and reason codes.

## 3.7 Base Operations & Infrastructure

Owns authentication/authorization verification, secret vault, service identity, deployment configuration, durable event transport, observability, backups, restore tests and environment isolation. Infrastructure health is a trading input: degraded DB, clock skew, event lag, secret retrieval, broker session or data stream can block new entries.

## 3.8 Mission Analysis & Learning

Backtest and simulation engines reproduce strategy logic against recorded market data and explicitly versioned cost/execution models. Walk-forward evaluation prevents parameter selection on the same data used for final validation. Attribution decomposes results by strategy, instrument, regime, session, direction, duration, entry/exit and cost category. AI summaries are explanatory overlays, never replacement for source metrics.

## 3.9 Organizational mapping: wings and squadrons

The product workshop proposes six wings and twenty squadrons. This is a functional taxonomy, not a required runtime topology:

| Wing | Proposed squadrons | Maps mainly to domains |
|---|---|---|
| WING-01 Command & Control | Central Command; Operations Control; Configuration & Authority | I, VI |
| WING-02 Intelligence & Surveillance | Market Data & Reconnaissance; Market Surveillance; Market Intelligence; Economic & News Intelligence | II, VI |
| WING-03 Quantitative Research & Strategy | Quantitative Research; Strategy Development; Strategy Evaluation & Selection | II, III, VII |
| WING-04 Mission Planning & Decision | Opportunity Discovery; Mission Planning; Trade Decision | I, II, III |
| WING-05 Trading & Execution Operations | Risk Defense; Order Management; Execution Operations; Position & Portfolio Management | IV, V |
| WING-06 Performance, Learning & Support | SQ-18 Performance & Analytics; SQ-19 Learning & Model Research; SQ-20 Infrastructure & Operational Support | VI, VII |

The twenty-squadron catalog in the source is a proposal. Preserve it as a navigation/ownership vocabulary until the owner approves names and responsibilities. Do not create twenty daemons, containers or microservices merely to match the analogy.

## 3.10 Agent governance

Every agent has a unique ID, owner, category, model/runtime version, input schema, output schema, capability set, resource budget, timeout, rate limit, data classification and audit policy. Permissions are deny-by-default. AI agents have no financial execution authority. Deterministic agents may produce trade intents but still pass the same risk and OMS flow.

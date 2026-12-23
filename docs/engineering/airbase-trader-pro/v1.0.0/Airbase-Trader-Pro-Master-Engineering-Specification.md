# AIRBASE TRADER PRO

## Master Engineering Specification and Complete Development Documentation

**Version:** 1.0.0  
**Date:** 23 December 2026  
**Status:** Consolidated engineering baseline; owner approvals are explicitly identified.

This is the consolidated single-file edition of the modular documentation package. The separate files in `docs/` remain the preferred maintainable source. It includes product requirements, architecture, domain/component contracts, operating modes, broker integration, quantitative research, ITME, risk, OMS/EMS, market data, data/audit, APIs, AI, security, UX, deployment, verification, roadmap, ADRs, reverse-engineering, runbook, failure register, traceability, configuration, diagrams, database/event contracts and C4 views.


---

<!-- Source document: 00-Package-Index-and-Governance.md -->

# Airbase Trader Pro — Engineering Documentation Package

**Package:** ATP-ENG-DOCS  
**Version:** 1.0.0  
**Date:** 23 December 2026  
**Status:** Consolidated engineering baseline — owner review required for explicitly marked proposals  
**Product:** Airbase Trader Pro  
**Target:** 2027 initial release; Capital.com CFD integration; ChatGPT and Gemini model integrations

## 1. Purpose and authority

This package consolidates the supplied Master Engineering Mandate, Master Technical Specification, Operating System Blueprint, approved High-Level System Architecture, Full-System Development Plan, and Product Vision Workshop Record. The documents are preserved in `source-baselines/` with branding normalized to **Airbase Trader Pro**. This package is the implementation-oriented reference. Where a conflict exists, this index explains the governing interpretation; unresolved decisions remain explicit and are not treated as approvals.

The governing architecture is the **seven-domain architecture** in document 02. The **four operational hubs** in document 15 are the cockpit/navigation model. The **six wings and twenty squadrons** in document 03 are a proposed organizational taxonomy. These are three different views of one system and must not be translated mechanically into three separate sets of deployed services.

## 2. Safety and scope statement

Airbase Trader Pro is intended to conduct real-money, API-driven intraday CFD trading. It is not yet demonstrated to be production-ready or authorized to trade live capital. The uploaded bootstrap is a local prototype only. No claim in this package constitutes proof of a working Capital.com connection, verified broker account, green remote CI, live authorization, execution correctness, or profitability.

**Primary invariant:** market intelligence, strategies, and AI may propose; deterministic risk and authorization controls decide whether an action is permitted; the OMS/EMS and broker adapter perform only authorized actions; broker-confirmed state is authoritative for real orders and positions.

No system or strategy can guarantee returns. Capital preservation, operational integrity, and net-of-cost validation take precedence over trade frequency.

## 3. Reading order

| Order | Document | Primary use |
|---:|---|---|
| 1 | `01-Product-Vision-and-System-Requirements.md` | Product mission, scope, requirements and success criteria |
| 2 | `02-System-Architecture-Design.md` | Governing architecture, domains, planes and deployment principles |
| 3 | `03-Domain-and-Component-Specification.md` | Component ownership, boundaries and organizational mapping |
| 4 | `04-Operating-Modes-and-Lifecycle.md` | Operating modes, platform lifecycle, strategy and account-state separation |
| 5 | `05-Capital-com-Broker-Integration.md` | Broker abstraction, Capital.com connectivity and conformance |
| 6–10 | Quant, ITME, risk, execution, market data | Trading and safety critical-path design |
| 11–14 | Events/data, API, AI, security | Platform contracts and trust boundaries |
| 15–18 | UX, operations, verification, roadmap | Operator workflow and delivery controls |
| 19 | `19-ADR-Register.md` | Decisions, pending approvals and change-control template |
| 20 | `20-Reverse-Engineering-and-Reference-Review.md` | Field-tested engine patterns and licensing cautions |
| 21 | `21-Operator-Runbook.md` | Setup, startup, active trading, incidents and shutdown |
| 22 | `22-Risk-and-Failure-Mode-Register.md` | Failure scenarios, detection, containment and evidence |
| 23 | `23-Requirements-Traceability-Matrix.md` | Source requirement to document/test traceability |
| 24 | `24-Configuration-Management-and-Customization.md` | Profiles, settings, versioning and restore operations |
| 25 | `25-Architecture-Diagrams-and-State-Machines.md` | Runtime flows, state machines and deployment diagram |
| 26 | `26-Database-Schema-and-Event-Contracts.md` | Logical schema, constraints and event catalogue |
| 27 | `27-C4-Architecture-Views.md` | C4 context, container and component diagrams |

## 4. Source baseline inventory

1. `01-Master-Engineering-Mandate.md` — primary product mission, seven approved domains, ITME, Capital.com, AI, Black Box, notifications, security, performance, acceptance, operator procedures.
2. `02-Master-Technical-Specification.md` — indicator/strategy libraries, quantitative studio, customization, lifecycle and explicit live authorization.
3. `03-Operating-System-Blueprint.md` — engine decomposition, risk/AI separation, broker and execution architecture, research and stack.
4. `04-High-Level-System-Architecture.md` — approved seven domains, command/intelligence/execution planes, event model, risk authority and service boundaries.
5. `05-Full-System-Development-Plan.md` — four hubs, five modes, strategy governance, atomic reservations, Black Box and current release sequence.
6. `06-Product-Vision-Workshop-Record.md` — six proposed wings, twenty proposed squadrons, eight technical layers, data platform, workstation and roadmap.

The original uploaded files are the provenance sources. Source copies in this package are branding-normalized archival copies, not proof of implementation.

## 5. Reconciliation rules

- **Seven domains govern engineering decomposition.** The original High-Level System Architecture was explicitly approved as the foundational architecture.
- **Four hubs govern UX navigation:** Airbase Command, Airbase Intelligence, Airbase Fleet, Airbase Defense.
- **Six wings / twenty squadrons are organizational labels.** The source expressly calls the twenty-squadron list a proposal, not a formally approved production organization.
- **Five operational modes govern the trading control posture:** SURVEILLANCE, SIMULATION, PAPER_OPERATIONS, ASSISTED, AUTONOMOUS. The earlier three-mode manual/assisted/autonomous description is represented as interaction policy within the five-mode model; manual is not a sixth execution mode.
- **Platform lifecycle is a different state machine** from trading mode and broker account environment.
- **DEMO/LIVE is an account environment**, not a platform operating mode. A LIVE account connection does not imply permission to send live orders.
- **Initial AI integrations are ChatGPT and Gemini.** Both remain advisory-only unless a future ADR and explicit owner approval define a narrower, safe tool capability.
- **Modular monolith first.** Domain boundaries and typed events are mandatory; independent microservices are introduced only where scaling, isolation, availability, or team ownership justify them.
- **No invented broker capabilities.** Every Capital.com endpoint, payload, limit, instrument, order type, stop rule, hedge behavior, and account constraint is `VERIFY_AGAINST_BROKER_SPEC` until validated against the live official specification and the selected account.

## 6. Terminology

| Term | Meaning |
|---|---|
| Airbase Trader Pro | Product / platform name |
| Mission | Governed trading operation with strategy, thesis, limits, lifecycle and attribution |
| Squadron | Organizational grouping of related strategy agents; not necessarily a process |
| Strategy | Versioned deterministic or hybrid decision implementation |
| Agent | Bounded orchestration/analysis worker with explicit permissions |
| Trade intent | Non-executable proposal submitted by a strategy |
| Trade plan | Canonical, validated, risk-assessed proposed transaction |
| Reservation | Atomic temporary reservation of portfolio/platform capacity for one plan hash |
| ITME | Intelligent Trade Management Engine; active lifecycle manager for positions |
| OMS | Order Management System; durable order intent and lifecycle state |
| EMS | Execution Management System; broker interaction and execution control |
| Black Box | Append-only, tamper-evident lifecycle record and reconstruction interface |
| Broker truth | Broker-confirmed account, order, deal and position state |

## 7. Status vocabulary

- **APPROVED BASELINE:** directly specified as approved in source material or explicit owner instruction.
- **PROPOSED:** engineering recommendation pending owner approval.
- **VERIFY_AGAINST_BROKER_SPEC:** broker behavior or current contract must be checked before implementation/activation.
- **NOT IMPLEMENTED:** no verified code or operational evidence in the inspected prototype.
- **RELEASE BLOCKER:** must pass before the stated release gate.

## 8. Change control

Every change that affects architecture, capital risk, order semantics, account/environment routing, live authorization, strategy isolation, persistent event contracts, or broker conformance requires an ADR. Risk, authorization, OMS, EMS, broker, lifecycle and persistence changes require code-owner review, deterministic tests, fault-injection tests where applicable, and CI evidence on the exact commit to be released.

## 9. Package contents

Documents 24–27 add configuration/customization contracts, architecture/state diagrams, the logical database/event catalogue and C4 views. The `docs/` directory contains the consolidated specifications. `source-baselines/` contains the source documents under the new brand. `reference-materials/` contains a factual review of the uploaded bootstrap archive and external engineering references. The root README explains the package and safety boundary.


---

<!-- Source document: 01-Product-Vision-and-System-Requirements.md -->

# 1. Product Vision and System Requirements

## 1.1 Mission

Airbase Trader Pro is an integrated autonomous financial operations platform designed to observe selected financial markets, interpret market conditions, research and evaluate opportunities, deploy governed trading strategies, execute authorized CFD transactions through broker APIs, actively manage positions, preserve capital, reconcile broker state, and learn from measured outcomes.

The platform is modelled as a specialized trading airbase. Its command authority coordinates specialized intelligence, quantitative, strategy, mission, execution, defense, and learning capabilities. It is not a charting application, chatbot, signal generator, or single fixed trading bot.

## 1.2 Product objectives

| ID | Objective | Required outcome |
|---|---|---|
| OBJ-01 | Market awareness | Identify and validate market data from authorized sources |
| OBJ-02 | Financial intelligence | Produce structured market, regime, liquidity, volatility and event assessments |
| OBJ-03 | Quantitative research | Provide repeatable statistical, mathematical and algorithmic research |
| OBJ-04 | Opportunity discovery | Detect candidates and rank them against explicit evidence and constraints |
| OBJ-05 | Governed execution | Submit only authorized orders through supported broker protocols |
| OBJ-06 | Capital protection | Enforce deterministic risk and exposure rules independently of AI |
| OBJ-07 | Position operations | Manage complete position lifecycle, not just entry/exit signals |
| OBJ-08 | Institutional learning | Attribute results and validate strategy changes under controlled governance |
| OBJ-09 | Operational reliability | Recover safely, expose health, preserve state and limit failure propagation |
| OBJ-10 | Owner command | Provide transparent control, configuration, approval and audit capabilities |

## 1.3 Initial release scope

**Broker:** Capital.com, via its supported API, for eligible CFDs.  
**AI model providers:** OpenAI ChatGPT and Google Gemini through a provider-neutral AI gateway.  
**Trading horizon:** intraday, short-duration positions; frequency is to be derived from measured feed, spread, latency, slippage and execution characteristics, not assumed.  
**Capital:** support a DEMO validation path and a separately authorized LIVE path. Live-money capability is a target scope, not an existing capability proven by the uploaded prototype.  
**Instrument categories requested:** forex/currencies, commodities, cryptocurrencies, indices, interest rates, shares/equities and bonds. Actual availability depends on product type, jurisdiction, account, market hours, permissions and broker API support. Each instrument requires broker discovery and conformance evidence. `VERIFY_AGAINST_BROKER_SPEC`.

## 1.4 Product requirements

### Functional

- Maintain a canonical instrument registry mapped to broker epic/symbol identifiers and instrument metadata.
- Ingest live quotes and historical bars from authorized sources; validate ordering, timestamp, freshness, completeness and price sanity.
- Calculate reusable indicators and quantitative features with versioned implementations and declared warm-up/data requirements.
- Maintain a strategy library with built-in and custom strategies, explicit contracts, version pinning and promotion gates.
- Detect market regimes and opportunities; strategy output must be a proposal, never direct broker access.
- Construct missions with strategy version, account, instrument, side, rationale, risk budget, expiry and invalidation conditions.
- Run deterministic pre-trade checks, position sizing and atomic capacity reservation.
- Persist durable order intent before broker submission and use idempotency/reconciliation to handle uncertain responses.
- Manage active trades through ITME, including thesis evaluation, stop protection, partial exits, trailing logic, risk reduction and full closure.
- Reconcile internal views with broker-confirmed accounts, working orders, deals and positions.
- Maintain tamper-evident Black Box records with decision provenance and replay/reconstruction support.
- Provide backtesting, replay, paper operations, walk-forward validation, stress tests and strategy attribution.
- Support explicit user configuration, configuration versioning, restore defaults, import/export, lifecycle start/offline and operational alerting.
- Provide AI-assisted interpretation, research support and summaries through ChatGPT and Gemini, with schema validation and strict permissions.

### Non-functional

- Deterministic financial calculations using decimal/fixed-point representations where currency/contract precision matters.
- Fail-closed behavior for missing/stale/invalid data, unresolved authorization, invalid risk, unknown broker state, expired reservation, or reconciliation discrepancy.
- Durable auditability for all state-changing operations.
- Least-privilege identity, secret isolation, signed/versioned components and environment separation.
- Observable latency, error rate, queue depth, data freshness, reconciliation drift, risk headroom and strategy health.
- Recovery and restart must reconstruct or reconcile state before execution is re-enabled.
- Modular architecture with stable, typed contracts and replaceable broker/model adapters.

## 1.5 Trading philosophy and measurable edge

Airbase must optimize **net-of-cost risk-adjusted performance**, not raw trade count or win rate. For strategy evaluation:

`Net expectancy = P(win) × average win − P(loss) × average loss − commissions − spread cost − financing/funding − slippage − other execution costs.`

Report expectancy with sample size, confidence intervals, instrument/regime coverage, drawdown, tail loss, turnover, exposure, duration and out-of-sample performance. A positive backtest alone is insufficient. No strategy is promoted solely because of an AI score or an in-sample equity curve.

## 1.6 Success metrics

Metrics are measured before numerical SLAs are approved. Baseline collection is required first.

- Market data freshness and completeness by instrument/timeframe.
- Strategy signal-to-intent latency and end-to-end order stage latency (p50/p95/p99).
- Rejected/blocked trade-intent reasons and risk gate coverage.
- Order acknowledgement, fill, partial-fill, cancellation and unknown-state rates.
- Reconciliation drift and time-to-reconcile.
- Slippage versus decision quote and arrival quote; spread/fees/funding impact.
- Gross and net P&L, expectancy, Sharpe/Sortino where meaningful, max drawdown, CVaR/tail metrics, turnover and capacity.
- ITME response latency, invalid adjustment rate, protection gap and managed-position coverage.
- Service uptime, recovery time, data loss, alert delivery and audit-chain verification.

## 1.7 Out of scope for initial activation

- Guaranteed profitability or loss elimination.
- Unsupported instruments or account environments.
- Direct strategy-to-broker connectivity.
- LLM-authorized order writes, risk-ceiling changes or live permission grants.
- Unrestricted user code execution or user code in the critical execution process.
- Claims of exchange-colocation or microsecond HFT. Intraday responsiveness must be described using measured platform/broker latency.
- Automatic deployment of newly generated strategies into LIVE.

## 1.8 Critical assumptions and failure modes

| Assumption | Failure mode | Required response |
|---|---|---|
| Broker API session is valid | Token expiry, session loss, account mismatch | Stop new entries; reconnect and revalidate; reconcile before resume |
| Market data is fresh | Stale or missing price | Block new trade; freeze unsafe adjustments; use pre-approved broker-side protection if verified |
| Instrument metadata is correct | Wrong contract multiplier, tick, min size or currency | Block order construction pending refresh/conformance |
| Model output is usable | Timeout, refusal, malformed schema, hallucination | Ignore model advice; deterministic system continues in safe posture |
| Internal state matches broker | Missed fill, external/manual action, disconnect | Mark UNKNOWN/RECONCILIATION_REQUIRED; query broker; never guess |
| Process can safely go offline | Open position loses active supervision | Warn operator; offer MANAGE_ONLY or verified broker-protection handoff |

## 1.9 V1 acceptance principle

V1 is accepted only when all critical workflows pass in an isolated DEMO environment, including restart recovery, order uncertainty, partial fills, stale data, kill switch behavior, Black Box verification, and explicit LIVE authorization controls. LIVE release additionally requires exact-commit CI, independent security review, broker conformance, operator sign-off, risk-limit approval, monitoring, disaster recovery rehearsal and a controlled canary plan. This package does not claim these gates have passed.


---

<!-- Source document: 02-System-Architecture-Design.md -->

# 2. System Architecture Design

## 2.1 Governing baseline

The approved logical architecture consists of seven cooperating domains, supported by shared event-driven infrastructure. These domains define responsibility and contracts, not a mandatory physical topology. The first production shape should be a modular monolith or a small number of deployable services with strict domain boundaries. Split components into independent services only when availability, scaling, security isolation, deployment cadence or ownership justify the operational overhead.

## 2.2 Seven architectural domains

| Domain | Name | Responsibilities |
|---|---|---|
| I | Command & Control | Command Center, Mission Control, Fleet Orchestrator, capital allocation, policy/authorization, configuration, identities |
| II | Intelligence & Surveillance | Market data, validation, market intelligence, regime, volatility, liquidity, correlation, event/sentiment, opportunity and features |
| III | Fleet & Strategy Operations | Strategy registry/runtime, autonomous agents, lifecycle, deployment, monitoring, Trade Intent Gateway and attribution inputs |
| IV | Execution & Engagement | OMS, EMS, routing where applicable, broker adapters, order state, execution tracking, positions and reconciliation |
| V | Defense & Risk Management | Pre-trade authorization, sizing, strategy/portfolio/system limits, drawdown, exposure, profit protection, kill switches and circuit breakers |
| VI | Base Operations & Infrastructure | Deployment, event transport, telemetry, logging/tracing, identity/secrets, configuration, backup and disaster recovery |
| VII | Mission Analysis & Learning | Trade/strategy/portfolio analytics, execution quality, backtesting, simulation, walk-forward, model evaluation and lifecycle governance |

## 2.3 System context and planes

Three logical planes separate authority and workload:

1. **Control plane:** user/operator identity, policies, mission creation, configuration, fleet orchestration and authorizations.
2. **Intelligence/data plane:** live/historical market data, feature computation, regime analysis, AI interpretation, research and strategy evaluation.
3. **Execution plane:** risk authorization, reservations, OMS/EMS, broker sessions, fills, positions, ITME protection actions and reconciliation.

Command-plane outages must not silently remove protection from positions already open. A bounded execution/management runtime should continue only with locally available, valid policies and data. If its safe operating conditions fail, it must block new entries and apply the configured degraded-position policy.

## 2.4 Logical architecture diagram

```mermaid
flowchart TB
  OP[Operator / Administrator] --> UI[Four-Hub Control Workstation]
  UI --> API[API Edge + Identity + RBAC]
  API --> CMD[Domain I: Command & Control]
  CMD --> POL[Policy / Authorization]
  CMD --> FLEET[Fleet Orchestrator]
  MD[Domain II: Market Data & Intelligence] --> BUS[Typed Event Bus + Durable Outbox]
  BUS --> INTEL[Regime / Features / Opportunity]
  INTEL --> STRAT[Domain III: Strategy Runtime]
  STRAT --> TIG[Trade Intent Gateway]
  TIG --> RISK[Domain V: Deterministic Risk Authority]
  RISK --> RES[Atomic Risk Reservation]
  RES --> OMS[Domain IV: OMS / EMS]
  OMS --> ADAPT[Broker Adapter Port]
  ADAPT --> CAP[Capital.com Adapter]
  CAP --> BRK[Capital.com DEMO or LIVE API]
  BRK --> RECON[Broker Reconciliation]
  RECON --> POS[Position Ledger + ITME]
  POS --> RISK
  BUS --> AUDIT[Domain VI: Append-only Audit / Black Box]
  OMS --> AUDIT
  POS --> AUDIT
  AUDIT --> ANA[Domain VII: Mission Analysis & Learning]
  AI[AI Model Gateway: ChatGPT + Gemini] -. advisory .-> INTEL
  AI -. bounded narrative .-> ANA
  SEC[Identity / Secrets / Security] --- API
  OBS[Metrics / Logs / Traces / Alerts] --- CMD
  OBS --- ADAPT
  OBS --- POS
```

## 2.5 Authority boundaries

- The operator configures policies and grants/revokes platform authorizations.
- Strategies submit TradeIntents; they do not submit broker requests.
- AI services provide advisory content and structured analytical outputs. No broker credentials, direct OMS write permission, live-mode switch, strategy enablement, or risk-limit mutation permission is provided.
- Risk authority is a non-bypassable execution gate; it may reject, resize, suspend or initiate a protected exit according to policy.
- Only the execution domain holds broker order-write credentials and invokes broker write endpoints.
- Broker-confirmed state governs actual account/order/deal/position state. The internal ledger is a projection and operational model which must be reconciled.

## 2.6 Event-driven design

All cross-domain state transitions use typed, versioned events or command contracts. Each envelope includes `event_id`, `event_type`, `schema_version`, `occurred_at`, `producer`, `aggregate_id`, `correlation_id`, `causation_id`, `account_ref`, and payload. Persist an outbox record in the same transaction as the business state change. Consumers use inbox/deduplication records and idempotent handlers. Delivery is at-least-once; do not claim global exactly-once processing.

The hot path (market tick → strategy intent → risk → reservation → OMS → broker) is isolated from analytics, model evaluation and user dashboards. Slow consumers cannot backpressure safety-critical order-state transitions without explicit queue policy.

## 2.7 Storage architecture

- **PostgreSQL:** authoritative transactional domain state, account mappings, order/position projections, reservations, configuration versions, strategy registry, authorization, event outbox/inbox and audit metadata.
- **Time-series storage:** market bars/ticks and computed features; select Timescale/Postgres partitioning or a dedicated store after workload tests.
- **Redis/cache:** ephemeral cache, rate-limit state or fast read models only; never sole source for critical financial state.
- **Object storage:** versioned strategy artifacts, test outputs, chart exports and immutable backup snapshots.
- **Analytical store:** optional columnar warehouse when event volume/analytics justify it.
- **Event transport:** in-process bus plus durable DB outbox for initial implementation; NATS JetStream/Kafka may be evaluated if independent streaming scale is needed.

## 2.8 Technology direction

**Backend:** Python-first for domain orchestration and quantitative development; FastAPI/Pydantic-style typed APIs; SQLAlchemy/Alembic or equivalent migration discipline; HTTP client and websocket adapters. Rust is reserved for measured CPU/latency bottlenecks, not used pre-emptively. Pin language/runtime and dependencies in CI; the prototype currently declares Python `>=3.11` and no production dependencies.

**Frontend:** React/TypeScript. The source documents differ on Vite versus Next.js. Preserve the framework already present in the active repository unless an ADR compares routing, SSR, deployment, auth, bundle and maintainability requirements. Monaco is the proposed code editor. Charting and grid libraries are replaceable components.

**Identity:** Firebase Auth is named by the development plan, but provisioning and integration are not confirmed. Keep identity behind OIDC/JWT verification adapters to avoid provider lock-in.

**Database hosting:** Cloud SQL PostgreSQL is a target in the development plan; actual cloud project, instance, backups, IAM and network controls remain unverified.

## 2.9 Reliability patterns

- Circuit breakers and bounded retries for external APIs.
- Exponential backoff with jitter for reads; carefully controlled retries for writes.
- Idempotency keys for commands and orders.
- `UNKNOWN` order state when broker response is uncertain; reconcile before retry.
- Bounded queues, dead-letter visibility and replay controls.
- Immutable audit/append correction events rather than destructive edits.
- Fail-closed entry authorization on missing market data, risk inputs, account binding or live authorization.
- Startup readiness gate requires broker reconciliation before re-enabling trade writes.

## 2.10 Physical deployment evolution

Initial target: a protected API/backend deployment, PostgreSQL, static/web workstation, background workers and secret manager. Demo and Live credentials/environments are isolated. Separate processes can be used for strategy sandbox and market-data streaming. A cluster, dozens of microservices or multi-region deployment are not V1 prerequisites. Architecture must preserve clear ports/adapters so services can be extracted later.

## 2.11 Architecture constraints

- No synthetic market quote may enter the production/paper decision path.
- Paper trading uses authentic live broker bid/ask data but a virtual ledger; it never invokes broker order-write endpoints.
- Simulation/replay uses traceable historical bars/ticks and explicit execution assumptions.
- No user strategy code executes in the broker credential process.
- AI provider outages cannot disable deterministic risk, OMS state management or broker reconciliation.
- New strategies or AI models do not become LIVE merely because they compile or pass a single backtest.


---

<!-- Source document: 03-Domain-and-Component-Specification.md -->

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


---

<!-- Source document: 04-Operating-Modes-and-Lifecycle.md -->

# 4. Operating Modes and Lifecycle

## 4.1 Three independent dimensions

The user interface and backend must never compress these concepts into a single status badge:

- **Trading operating mode:** which activity and write permissions are allowed.
- **Platform lifecycle state:** whether Airbase Trader Pro is starting, ready, managing or offline.
- **Broker account environment:** whether the connected broker account is DEMO or LIVE.

A platform can be READY in SURVEILLANCE while connected to a DEMO account; a LIVE account may be connected but execution disabled; or the platform may be MANAGING a broker position while blocking all new entries.

## 4.2 Five operational modes

| Mode | Data | Virtual ledger | Broker writes | Required controls |
|---|---|---:|---:|---|
| SURVEILLANCE | Live/authorized read-only feeds | No trade simulation required | Never | Read-only credentials/adapter policy; no OMS write route |
| SIMULATION | Recorded historical/replay data | Yes | Never | Deterministic replay clock and versioned fill/cost model |
| PAPER_OPERATIONS | Genuine live broker quotes | Yes | Never | Hard network/credential route denying broker write operations |
| ASSISTED | Live feed; DEMO or LIVE account per explicit setup | Optional for pre-trade | Only after explicit operator clearance per proposed action | Proposal preview, account/environment check, risk approval, one-time approval token |
| AUTONOMOUS | Live feed; DEMO or LIVE | Not used for broker execution | Only within explicitly granted standing policy | Owner-approved scope, limits, expiry, strategy promotion, continuous risk gate |

Manual operation is a user interaction and order-proposal workflow, not a sixth platform mode. The earlier mandate's Manual/Assisted/Autonomous language maps into the five-mode model as follows: manual control is available in SURVEILLANCE/PAPER for analysis and in ASSISTED for a specifically approved trade; autonomous operation is the governed AUTONOMOUS mode.

## 4.3 Mode enforcement

Mode enforcement must exist server-side at API, application service, OMS and broker-adapter boundaries. Hiding a button is not a security control. Mode transition commands require authenticated actor, role, step-up/MFA where appropriate, CSRF protection for browser mutation, explicit current mode and audit event.

- SIMULATION and PAPER_OPERATIONS adapters must implement a contract with no broker write capability, not merely a runtime boolean.
- ASSISTED approval is bound to one canonical trade-plan hash, account, instrument, side, size, price constraints and expiry. Any material change invalidates the approval.
- AUTONOMOUS authorization is scoped to account, instrument universe, strategies/versions, risk envelope and time. It is revocable; each individual trade still passes risk and reservation checks.
- No mode switch may bypass open-order reconciliation or risk checks.

## 4.4 Platform lifecycle state machine

Proposed states drawn from the Master Technical Specification:

`OFFLINE → STARTING → SYNCHRONIZING → VALIDATING → READY → MONITORING → MANAGING → TRADING`

Exceptional/support states: `STOPPING`, `DEGRADED`, `RECOVERING`.

State meaning:

- **OFFLINE:** platform workers and active market subscriptions are stopped; open broker positions may still exist and are no longer actively managed by this process unless a separate management service remains active.
- **STARTING:** load signed configuration, service identity, secrets references and persistent state.
- **SYNCHRONIZING:** obtain broker account/order/deal/position snapshots; sync market history incrementally from durable checkpoints.
- **VALIDATING:** verify account binding, instrument metadata, risk policies, freshness, event backlog, state checksums and reconciliation.
- **READY:** infrastructure healthy and read-only/controlled actions possible; no implied permission to enter trades.
- **MONITORING:** observe market/portfolio and generate analysis/proposals without new autonomous order writes.
- **MANAGING:** ITME supervises existing positions; entry gate remains disabled if manage-only posture is set.
- **TRADING:** new entries may be admitted only if mode, account authorization, risk and strategy promotion gates all pass.
- **STOPPING:** stop new entries first; drain or persist work, cancel only according to explicit policy and preserve reconciliation capability.
- **DEGRADED:** one or more critical dependencies are unhealthy; block new entries and apply the specified position-management policy.
- **RECOVERING:** restore services, replay events, re-sync state and reconcile before returning to READY/MANAGING/TRADING.

## 4.5 START procedure

1. Authenticate the operator and load environment-specific configuration.
2. Verify service versions, database reachability, schema version and clock health.
3. Retrieve secrets by reference; never print credential values.
4. Establish the selected broker environment/account session using the adapter.
5. Fetch broker account, working-order, deal and position state.
6. Synchronize missing market history from the last durable checkpoint; validate gaps and timestamps.
7. Restore mission/strategy/ITME state and pending reservations.
8. Reconcile broker state with internal projections; resolve or quarantine discrepancies.
9. Verify risk policy, authorization expiry and active kill-switch state.
10. Start permitted streams/workers and publish readiness evidence.
11. Enter MONITORING or MANAGING first. Enter TRADING only on a separate explicit authorization path.

A START command never silently grants LIVE trading permission.

## 4.6 OFFLINE and safe shutdown

Before OFFLINE, show the operator open positions, working orders, active missions, last broker sync and verified broker-hosted protections. Stop new entries immediately. Then choose a documented policy:

- **MANAGE_ONLY handoff:** keep the minimum ITME, broker connection and reconciliation workers active while disabling new entries. Preferred when positions remain open.
- **PROTECTION_HANDOFF:** verify broker-side stop/limit protection on each eligible position, document limitations and transfer responsibility to the broker where supported.
- **FULL_OFFLINE:** only after explicit risk warning/confirmation; stop market streams, strategies, indicators, AI jobs and schedulers. State clearly that active position management has ceased.

Broker-held stops may remain, but existence, accepted level, validity and behavior must be confirmed per order and account. Never assume that a platform stop is broker-hosted. Do not claim the platform can cancel or manage a position while offline.

## 4.7 Strategy lifecycle — 16-state proposal

The development plan calls for a 16-state governance lifecycle but does not fully define all labels. The following is a **PROPOSED** mapping requiring owner approval and implementation reconciliation:

1. DRAFT
2. VALIDATING
3. VALIDATION_FAILED
4. READY_FOR_BACKTEST
5. BACKTEST_RUNNING
6. BACKTEST_PASSED
7. WALK_FORWARD_RUNNING
8. WALK_FORWARD_PASSED
9. SIMULATION_ACTIVE
10. PAPER_READY
11. PAPER_ACTIVE
12. DEMO_READY
13. DEMO_ACTIVE
14. LIVE_READY
15. LIVE_ACTIVE
16. EMERGENCY_HALTED

Transitions are guarded. LIVE_READY requires approved evidence, explicit owner authorization, allowed account, risk envelope, release gate and immutable artifact hash. Emergency halt is reachable from any active state. Reinstatement requires incident review and revalidation; it is not an automatic transition.

## 4.8 Recovery invariants

- Unknown broker state blocks re-submission and new exposure.
- Existing positions remain visible even when strategy runtime is unavailable.
- ITME resumes from persisted state only after market/broker data freshness and broker reconciliation are verified.
- Reservations are reloaded and checked for expiry/commit/release; never recreate a reservation from assumptions.
- Event replay is deterministic and idempotent; corrected facts are appended, not silently rewritten.


---

<!-- Source document: 05-Capital-com-Broker-Integration.md -->

# 5. Capital.com Broker Integration

## 5.1 Integration objective

Capital.com is the first broker connector. The architecture must support multiple brokers through stable domain ports and versioned provider adapters without assuming that all brokers expose equivalent CFD products, order types, account fields, sessions or position semantics.

Official API entry point: <https://open-api.capital.com/>. The broker specification and account-specific behavior take precedence over assumptions in this document.

## 5.2 Broker abstraction

Define provider-neutral interfaces for:

- `AuthenticationPort`: create/refresh/close session, validate session identity, environment and account scope.
- `AccountPort`: list/select accounts; retrieve balance, equity, margin and trading preferences.
- `InstrumentPort`: search/list instruments; retrieve precision, size, margin, trading hours, currency, contract and dealing rules.
- `MarketDataPort`: stream quotes and retrieve historical bars/prices.
- `OrderExecutionPort`: create, amend, cancel and retrieve orders/deals where supported.
- `PositionPort`: retrieve open positions, close/reduce positions and modify protection where supported.
- `ReconciliationPort`: fetch authoritative broker snapshots and compare them to internal projections.
- `BrokerCapabilityPort`: declare supported capabilities, environment, limits and unsupported features.

The domain layer should use normalized types while retaining raw provider payloads and provider-specific metadata for traceability. Do not erase distinctions that affect execution semantics.

## 5.3 Environment isolation

Use separate DEMO and LIVE base URLs, credentials, session pools, account references, secret paths, network policies, database environment tags and deployment configuration. Never accept an environment string directly from a strategy. The environment is resolved from the authorized account binding at the server-side policy layer.

The currently documented endpoints observed during the 23 December 2026 review include:

- DEMO: `https://demo-api-capital.backend-capital.com/`
- Production: `https://api-capital.backend-capital.com/`

These values, endpoint paths and semantics are `VERIFY_AGAINST_BROKER_SPEC` on every implementation release. Do not construct the base URL from a user-supplied string.

## 5.4 Authentication and session management

- Require broker-side account security prerequisites, including two-factor authentication where required by the broker.
- Store API key/password only in a managed secret store; never in application source, frontend state, logs, exception messages, screenshots or trade records.
- Use short-lived session tokens only in memory or a protected encrypted session store with a narrow service identity.
- Track session creation, last activity, expiry, environment, account reference and connection health; never log raw tokens.
- Refresh/re-authenticate using bounded backoff. Avoid synchronized reconnect storms.
- On authentication failure or account mismatch, disable new entries and alert the operator.
- Keep DEMO and LIVE secrets physically/logically distinct.

`VERIFY_AGAINST_BROKER_SPEC`: session creation fields, CST/X-SECURITY-TOKEN header details, refresh semantics, inactivity timeout, API key lifecycle, 2FA policy and rate limits.

## 5.5 Current API behavior observed — revalidate

The official Capital.com public API documentation was checked on **23 December 2026**. The following values are implementation observations, not permanent constants. Every item is `VERIFY_AGAINST_BROKER_SPEC` before implementation and deployment:

- DEMO and production have separate base URLs; REST access uses a session created through `POST /session`.
- REST session inactivity expiry is documented as 10 minutes. WebSocket connections close after five minutes without messages in either direction; `ping` keeps the WebSocket connection/session alive. If the session ends, the WebSocket is closed and subscriptions must be recreated after a new session.
- `ping` must be sent more frequently than the five-minute WebSocket idle limit and before the 10-minute session inactivity limit; schedule with safety margin.
- The normal request rate is 10 requests/second per user for each endpoint. `POST /session` has a tighter limit of 1 request/second and 20 requests per five minutes per API key, plus 500 requests per five minutes per client IP. `GET /session/encryptionKey` has its own 1 request/second and 20 per five-minute API-key limit.
- WebSocket subscriptions allow up to 40 instruments for `marketData.subscribe` **and separately** up to 40 instruments for `OHLCMarketData.subscribe` on each connection. A connection that cannot receive updates in time may be closed with code `4500`.
- The documentation currently states 1,000 requests/hour per user for each of `POST /positions` and `POST /workingorders`, separately counted for DEMO and LIVE. A pending-order `PUT /workingorders/{dealId}` counts against the working-order request budget.
- Several list parameters, including market epic/market-ID requests, are capped at 50 items per request. The platform must page/chunk supported requests and honor `429` responses rather than repeatedly retrying.
- The documentation says 2FA should be enabled before API key generation.
- Switching account type with `PUT /session` removes WebSocket subscriptions even if the socket remains connected; the adapter must resubscribe and verify data flow.

The official API notes that stop-loss and take-profit values cannot be set when trading **real stocks**. Do not generalize this to every CFD equity instrument; product type and exact account/instrument capability must be confirmed before enabling protection behavior.

All these limits and semantics must live in a versioned broker capability profile, with conservative local scheduling and conformance tests. Do not hard-code provider limits in strategy code. See <https://open-api.capital.com/> and the API's current FAQ/changelog.

## 5.6 Account discovery and operator selection

Protected discovery sequence:

1. Operator enters broker credentials in a protected server-side secret workflow.
2. Backend authenticates against DEMO only during the initial integration milestone.
3. Adapter retrieves accounts and normalizes environment/account identifiers.
4. UI presents account type, account identifier masked for display, currency, balance/equity/margin and broker-reported account preferences.
5. Operator explicitly selects the intended account.
6. Backend stores a stable account binding; UI confirmation alone is not trusted.
7. Re-read the selected account and environment server-side and verify it matches the selected reference.
8. Persist discovery timestamp, capability snapshot and evidence hash; credentials remain in secret storage.

No account selection or credential entry authorizes LIVE order placement.

## 5.7 Instrument master and category support

Requested initial candidate categories: forex, commodities, cryptocurrencies, indices, interest rates, equities/shares and bonds. Availability is instrument-, account-, region-, market-hour- and product-specific. The adapter must discover actual broker epics and metadata. A broad category label must never be treated as proof of product support.

Required metadata where supplied: broker epic, canonical instrument ID, display name, asset category, CFD/underlying product type, quote currency, contract size/value, minimum/maximum deal size, deal-size increment, tick size, decimal precision, minimum stop/limit distance, margin/leverage, trading hours, market status, financing/funding terms, expiry/roll behavior and allowed order/stop types.

Missing or stale metadata that affects price, size, margin or stop validity blocks trade construction.

## 5.8 Market data adapter

Normalize each quote into `{instrument_id, broker_epic, bid, ask, broker_timestamp, received_at, sequence_if_available, source, quality_state}`. Validate `bid > 0`, `ask >= bid`, timestamp order, maximum age, spread sanity, duplicate sequence, gaps and reconnect recovery. No fabricated midpoint or interpolated price can be used as an executable quote.

For candle history, normalize OHLCV and timeframe with explicit timezone and bar-close semantics. Track history checkpoints and backfill gaps after outage. Record source and adjustment/correction provenance.

## 5.9 Order and position semantics

Every operation is explicitly capability-gated:

- create market/limit/stop entry only if supported for selected account and instrument;
- amend/cancel working order only where broker state and lifecycle permit;
- close/reduce full or partial position only if allowed by product and size increment;
- attach/amend stop-loss and take-profit only when supported;
- reconcile deal/position identifiers and netting/hedging account mode.

`VERIFY_AGAINST_BROKER_SPEC`: order endpoint contracts, accepted enum values, quote/dealing references, time-in-force semantics, guaranteed stop options, stop-distance constraints, position IDs, partial close semantics, netting/hedging behavior, margin fields, market order execution constraints and all account-specific capabilities.

Never assume a stop order is guaranteed or server-hosted. Verify broker acknowledgement and subsequent retrieval.

## 5.10 Broker conformance tests

A Capital.com adapter is not accepted based on successful login alone. Contract tests must cover:

- correct DEMO/production environment isolation;
- credential redaction and session expiry/reconnect;
- account discovery and operator-selected account verification;
- rate limiting and subscription limit behavior;
- instrument discovery/precision/size-step normalization;
- quote freshness, WebSocket heartbeat, reconnect and gap recovery;
- historical data timezone and bar semantics;
- create/amend/cancel/close lifecycle in DEMO;
- order submission timeout and UNKNOWN state recovery;
- partial fills, rejected orders, cancelled orders and broker manual/external actions;
- stop/limit validation and broker-reported protection state;
- reconciliation and account preference changes.

## 5.11 Multi-broker future support

No provider-specific field may leak into strategy logic. Adapters must declare capabilities and unsupported operations. A future broker must pass the same conformance suite plus product-specific tests before being enabled. Smart routing is an optional later layer and must not be claimed for the initial single-broker CFD connector.


---

<!-- Source document: 06-Quantitative-Research-and-Strategy-Framework.md -->

# 6. Quantitative Research and Strategy Framework

## 6.1 Research principles

The strategy system is an extensible quantitative environment, not an unrestricted script runner. Indicator calculations, strategy logic, portfolio policy and execution are versioned independently. Every strategy run can be reproduced from exact source/artifact hash, dependency lock, configuration, market-data snapshot, cost model, random seed (where relevant), runtime and engine version.

## 6.2 Indicator library

Built-in candidate families from the Master Technical Specification:

| Category | Initial candidates |
|---|---|
| Trend | SMA, EMA, WMA, HMA, VWMA |
| Momentum | RSI, MACD, ROC, CCI, Stochastic |
| Volatility | ATR, Bollinger Bands, Keltner Channels |
| Volume | OBV, MFI, VWAP, Volume Oscillator |
| Trend strength | ADX, DMI |
| Market structure | Swing highs/lows, pivot points |
| Price action | Candle patterns, break of structure |
| Statistical | Z-score, standard deviation, correlation |
| Advanced | Supertrend, Ichimoku, Donchian Channels |
| Custom | User-defined, imported and versioned components |

Each indicator declares metadata (stable ID, semver, code hash, author, description, license/source provenance), input schema, parameter validation, warm-up period, lookback, supported timeframes, output schema, null/NaN behavior, data-quality requirement and deterministic test vectors. Built-in source restoration and default-parameter restoration are two separate commands.

## 6.3 Strategy library and contract

Each strategy package contains:

- immutable version metadata and source hash;
- declared input instruments/timeframes and indicator dependencies;
- parameter schema with bounds/defaults;
- state schema and migration policy;
- warm-up/data sufficiency requirements;
- event-driven decision method that returns typed `TradeIntent` or `NoAction`;
- risk assumptions and intended holding horizon;
- supported operational modes;
- unit, property, integration and golden-output tests;
- documentation, known failure modes and source license/provenance.

Example proposal schema:

```json
{
  "intent_id": "uuid",
  "mission_id": "uuid",
  "strategy_id": "trend_momentum_v1",
  "strategy_version": "1.2.0",
  "instrument_id": "canonical-instrument-id",
  "side": "BUY",
  "order_preference": "MARKET",
  "reference_quote_id": "quote-event-id",
  "thesis": "structured rationale and evidence references",
  "invalidation": {"condition": "...", "expiry": "ISO-8601"},
  "risk_request": {"risk_budget": "decimal", "stop_reference": "..."},
  "created_at": "ISO-8601",
  "expires_at": "ISO-8601"
}
```

The Strategy Intent Gateway validates schema, source/version, mode eligibility, instrument whitelist, expiry, duplicate intent and authorization before forwarding to risk. The strategy package does not specify arbitrary broker payloads.

## 6.4 Quantitative engines

Specialized engines should be independently testable:

- market regime classification;
- volatility and volatility-of-volatility;
- liquidity/spread and execution quality;
- trend and momentum;
- mean-reversion and deviation;
- breakout and compression/expansion;
- multi-timeframe alignment;
- correlation and portfolio concentration;
- event/news-risk assessment;
- opportunity ranking;
- entry quality / limit-vs-market preference;
- position sizing;
- exit optimization and ITME support;
- strategy selection and portfolio allocation.

A strategy can compose these components, but shared calculations must come from common library versions to prevent subtly inconsistent duplicate implementations.

## 6.5 Feature and regime governance

Feature outputs include instrument, timeframe, event-time, calculation-time, indicator/feature version, source data range, quality flags and value. Regime outputs include classification, probability/confidence, evidence, expiry and model version. Regime inference never guarantees future market behavior and cannot independently authorize an order.

## 6.6 Backtesting and simulation

Backtest engine must support:

- deterministic historical replay;
- event-time ordering and no look-ahead;
- warm-up and data gaps;
- bid/ask-aware fills where available;
- spread, commissions, funding/financing, slippage and market-impact assumptions;
- order type, partial fill, latency and rejection simulation;
- stop/limit trigger policy and gap behavior;
- margin, leverage, contract size and currency conversion;
- portfolio-level concurrent strategy interactions;
- reproducible run IDs, artifact hashes and result bundles.

Simulation uses real historical market records and an explicitly versioned execution model. Paper operations consume authentic live broker quotes and a virtual ledger. Neither may create synthetic live prices.

## 6.7 Validation protocol

Promotion evidence should include:

1. static validation, dependency and license scan;
2. unit and property-based tests for calculations and state transitions;
3. in-sample development backtest;
4. chronological holdout/out-of-sample test;
5. walk-forward analysis with locked folds;
6. transaction-cost and slippage sensitivity;
7. regime and instrument stratification;
8. stress tests (spread widening, gaps, missing bars, latency, rejected/partial orders);
9. Monte Carlo/trade-sequence resampling where justified;
10. simulation and live quote paper operation;
11. DEMO execution and reconciliation validation;
12. controlled LIVE promotion with owner sign-off.

Report survivorship, selection and parameter-mining risks. Do not select strategies solely by Sharpe ratio; include drawdown, tail loss, net expectancy, turnover, exposure, trade count, distribution stability and confidence intervals.

## 6.8 Strategy promotion and rollback

Artifacts are immutable once promoted. Each deployment references a specific strategy artifact hash, dependency lock, parameter set and risk policy version. Rollback restores a previously approved version; it does not mutate the currently running process in place. Open positions retain explicit strategy/mission linkage and must continue to be managed under their stored policy even if new entries are disabled.

## 6.9 Quantitative Studio security

The browser editor (Monaco proposed) is a code-authoring surface only. Execution occurs in isolated workers/containers with CPU, memory, wall-time, disk and process limits. No secret mount, broker network, arbitrary egress, Docker socket, host filesystem, production DB credential or order API is exposed. Dependency installs use allowlists/lockfiles and scanned packages. Import/export includes metadata and license checks. Runtime output is captured and rate-limited.

## 6.10 Research output contract

A research report contains dataset/source ID, time range, timezone, universe, missing-data treatment, strategy hash, configuration, engine/runtime version, execution-cost model, validation splits, metrics, confidence/uncertainty, limitations, warnings and signed promotion recommendation. It must be possible to reproduce key tables and equity curve from the run artifact.


---

<!-- Source document: 07-Intelligent-Trade-Management-Engine.md -->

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
- `EXIT_INVALIDATION`: close when original thesis or defined invalidation is triggered.- `EXIT_RISK`: close/reduce due to system/portfolio/strategy risk event.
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


---

<!-- Source document: 08-Risk-Capital-and-Live-Authorization.md -->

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


---

<!-- Source document: 09-Order-Execution-and-Reconciliation.md -->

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


---

<!-- Source document: 10-Market-Data-and-Instrument-Master.md -->

# 10. Market Data and Instrument Master

## 10.1 Data authority

The instrument master and market data plane normalize multiple providers without manufacturing executable prices. Every value has source, observed time, received time, identity and quality state. Market data used to form or manage an executable plan must be traceable to an authorized broker feed or an explicitly approved historical source.

## 10.2 Quote model

Normalized quote:

```json
{
  "quote_id": "uuid",
  "instrument_id": "canonical-id",
  "provider": "capital_com",
  "provider_instrument_id": "broker-epic",
  "bid": "decimal-string",
  "ask": "decimal-string",
  "provider_timestamp": "ISO-8601",
  "received_at": "ISO-8601",
  "sequence": "optional-provider-sequence",
  "quality": "FRESH|DELAYED|STALE|MISSING|INVALID|RECOVERING",
  "source_payload_hash": "sha256"
}
```

Derived midpoint, mark or display price must be explicitly labelled and never substituted for an executable bid/ask.

## 10.3 Quality states

- `FRESH`: valid and within configured instrument/timeframe freshness threshold.
- `DELAYED`: known delay or timestamp lag beyond preferred threshold; use only for explicitly allowed read-only/research use.
- `STALE`: exceeded executable freshness threshold; block new trade decisions requiring current price.
- `MISSING`: no current observation.
- `INVALID`: schema/price/order/timestamp validation failure.
- `RECOVERING`: stream reconnected but sequence/gap backfill not yet complete.

Freshness thresholds are per instrument and market state; numerical values require measured evidence and configuration. A fresh timestamp does not guarantee correct source semantics.

## 10.4 Validation pipeline

1. Authenticate source and validate schema/version.
2. Map provider epic to canonical instrument ID.
3. Validate positive bid/ask, ask not below bid, valid precision and currency.
4. Validate provider timestamp, receive timestamp and allowed clock skew.
5. Detect out-of-order, duplicate, gap and sequence reset.
6. Check spread/outlier/price movement bounds against configured market conditions.
7. Update stream freshness and publish normalized quote event.
8. Persist required raw/normalized samples and gap markers.
9. On reconnect, backfill missed history and remain RECOVERING until consistency checks pass.

## 10.5 Instrument master schema

At minimum: canonical ID, provider, provider epic, display name, asset class, product type (CFD/underlying/etc.), base/quote currencies, quote precision, tick size, contract size/value, deal-size min/max/step, stop/limit distance rules, margin/leverage, trading hours/calendar, financing/funding, expiry/roll schedule, market status, allowed order types, price source, metadata version, effective date and last verified time.

Store instrument metadata snapshots effective-dated. A metadata change can alter sizing, risk, stop validity or P&L interpretation; it must generate an audit event and force affected strategies/trade plans to revalidate.

## 10.6 Historical synchronization

Maintain sync checkpoints per provider/instrument/timeframe with last complete bar, requested range, gap list, data version and checksum. START retrieves only missing intervals from last durable checkpoint, subject to broker availability and rate limits. Revisions/corrections are stored with source timestamp and revision provenance; do not silently overwrite values used by a prior backtest or decision replay.

Historical availability, granularity, adjustment rules, timezone and retention are `VERIFY_AGAINST_BROKER_SPEC`.

## 10.7 Multi-timeframe and candle semantics

Every bar includes start/end timestamp, timezone, open/high/low/close, volume or tick count where supplied, completed/in-progress flag, source and completeness quality. A strategy must declare whether it consumes completed bars or intrabar updates. No future bar information is exposed before event time. Ensure DST/session boundaries and daylight-saving transitions are tested.

## 10.8 Chart and analytics data

Charts may display quote, bar, indicator, drawing and event overlays. UI caching is not the source of trading truth. User-created drawings are workspace metadata; changing a drawing cannot mutate order risk settings unless an explicit validated action is submitted.

## 10.9 Zero synthetic quote invariant

No synthetic, simulated or interpolated quote may be labelled as live market data. Paper Operations uses authentic broker quotes; Simulation uses historical/replay datasets; any synthetic stress scenario must be visibly labelled and confined to an isolated test/research environment that cannot send broker writes.


---

<!-- Source document: 11-Data-Event-and-Black-Box-Architecture.md -->

# 11. Data, Event and Black Box Architecture

## 11.1 Data architecture principles

Use domain-owned transactional records, event outbox/inbox, market-data/time-series storage and immutable object artifacts. The database is authoritative for internal application state; the broker is authoritative for external trading state. Caches are disposable read optimizations, not financial records.

## 11.2 Core logical data domains

- Identity, service principals, roles and sessions.
- Broker provider, account binding, environment and capability snapshots.
- Instrument master and metadata revisions.
- Market quote/bar history and sync checkpoints.
- Indicator definitions/versions and calculation outputs.
- Strategy projects, immutable versions, parameters, dependencies and promotion evidence.
- Missions, fleet instances, agent runs and TradeIntents.
- Risk policies, risk decisions, capacity reservations and kill-switch states.
- Orders, broker acknowledgements, fills/deals, positions and reconciliation cases.
- ITME decisions, protection amendments and position snapshots.
- Operational/trading modes, lifecycle transitions and live authorizations.
- Events, outbox/inbox, audit journal and Black Box chain.
- Backtest, simulation, paper and model-evaluation runs.
- Workspaces, chart layouts, drawings, preferences and notifications.

## 11.3 Decimal and time discipline

Use database `NUMERIC/DECIMAL` types for prices, money, sizes, rates and contract values. Store currency separately and record conversions/rates used for risk/P&L. Store timestamps in UTC with source timezone/session metadata and monotonic receive sequence where available. Preserve original broker timestamp and received timestamp separately. Use database constraints for non-negative quantities, valid states and unique idempotency keys.

## 11.4 Transactional outbox/inbox

Business state change and outbox event are written in one transaction. Dispatcher publishes events and marks delivery attempt. Consumer stores inbox/deduplication marker in the same transaction as its state update. Retries are at-least-once and handlers are idempotent. Failed events are visible in dead-letter state with replay permission and audit trail.

## 11.5 Black Box objectives

The Black Box reconstructs the full causal chain of a trade and explains what the platform knew, decided, authorized, submitted and received. Required event families:

- source market observation and data-quality transition;
- feature/indicator and regime assessment;
- strategy artifact/version and TradeIntent;
- AI advisory input/output and model/schema version, if used;
- mission/policy/authorization state;
- risk decision, sizing inputs, reservation and canonical plan hash;
- OMS/EMS request, idempotency key, broker request/response references;
- broker order/deal/position confirmation and raw payload hash;
- ITME decisions, stop/partial/exit requests and broker confirmations;
- operator action, approval, configuration change and kill switch;
- reconciliation differences, resolution and final P&L attribution.

Clearly distinguish market fact, deterministic computation, model-generated interpretation, human approval, platform action and broker-confirmed outcome.

## 11.6 Tamper-evident hash chain

Canonicalize each event using a stable schema/version, UTF-8 encoding, deterministic key order, normalized decimal/timestamp representation and explicit null handling. Let `H_prev` be the previous chain hash and `E_canonical` the canonical event bytes:

`H_n = SHA256(H_prev || E_canonical)`

Each record stores event ID, sequence, previous hash, current hash, schema version, event payload/reference and timestamp. Periodically anchor chain heads to a separately protected store or signed checkpoint. Hash chaining detects alteration; it does not by itself prove source truth, prevent deletion by a privileged attacker, or provide legal nonrepudiation. Apply access control, retention, immutable backups and external anchoring.

## 11.7 Corrections and replay

Never edit or delete an already committed event to correct a mistake. Append a correction/superseding event referencing the original event ID, reason, actor, evidence and correction timestamp. Rebuild projections by deterministic replay from the immutable source stream and recorded rule versions. Corrections affect current projections while preserving the historical facts and prior decisions as originally made.

## 11.8 Black Box APIs and exports

Provide trade timeline retrieval, event provenance, chain verification, replay simulation, mission debrief export and restricted raw payload access. PII, account identifiers and secrets are redacted/masked based on role. Export bundles include event schema, versions, hashes and integrity report.

## 11.9 Retention and backup

Retention periods are owner/legal-policy decisions. Keep encrypted backups, point-in-time recovery where supported, immutable/offsite copies and regular restore tests. Audit and trade evidence must not be deleted by ordinary dashboard actions. Data retention and legal obligations require jurisdiction-specific review before LIVE deployment.


---

<!-- Source document: 12-API-and-Service-Contracts.md -->

# 12. API and Service Contracts

## 12.1 API principles

- Version public APIs (`/api/v1/...`) and publish OpenAPI schemas.
- Authenticate every request; authorize at service boundary using actor, role, account, environment, resource and capability.
- Use explicit command endpoints for mutations and read models for dashboards.
- Use idempotency keys for state-changing commands.
- Include correlation/causation IDs and stable machine-readable error codes.
- Return decimal values as strings in JSON to avoid client precision loss.
- Never expose broker secrets or raw session tokens to the frontend.

## 12.2 Proposed API groups

| Group | Example operations |
|---|---|
| Identity | current operator, sessions, roles, step-up verification |
| Platform lifecycle | get state, start, stop/offline, manage-only, recovery status |
| Operating mode | read mode, request mode transition, validate transition |
| Broker accounts | connect credential reference, protected discovery, select/verify account, capabilities |
| Live authorization | create request, confirm, inspect, revoke, expiry status |
| Instruments/market data | search instruments, metadata snapshot, watchlist, quote/history status |
| Indicators | list, inspect, create, validate, version, restore source/default params |
| Strategies | list, project, validate, test, backtest, promote, pause, rollback |
| Missions/fleet | create mission, activate/suspend/terminate, inspect agent health |
| Trade intents | submit proposal, explain validation, approve/reject (ASSISTED) |
| Risk | evaluate plan, inspect limits/headroom, view reservations, trip/reset kill switch |
| Orders | list, inspect, create via authorized flow, amend, cancel, reconcile |
| Positions/ITME | list, inspect timeline, request approved management action |
| Analytics | backtest runs, attribution, debrief, export |
| Black Box | timeline, verify hash chain, replay, export evidence |
| Workspace | layout/drawing preferences and JSON import/export |
| Operations | health/readiness, metrics, incidents, notifications |

These are logical endpoint groups, not final route contracts. Implement routes only after domain schemas and current repository conventions are confirmed.

## 12.3 Example command envelope

```json
{
  "command_id": "uuid",
  "idempotency_key": "client-generated-unique-key",
  "requested_at": "ISO-8601",
  "correlation_id": "uuid",
  "actor": {"operator_id": "opaque-id"},
  "account_ref": "server-issued-account-reference",
  "expected_version": 12,
  "payload": {}
}
```

The server resolves environment, account capability and authority from trusted persistent records. It never trusts a frontend-supplied `LIVE` flag or permission field.

## 12.4 Error contract

Return stable codes such as `AUTHENTICATION_REQUIRED`, `FORBIDDEN_CAPABILITY`, `ACCOUNT_NOT_VERIFIED`, `LIVE_AUTHORIZATION_REQUIRED`, `MODE_DISALLOWS_BROKER_WRITE`, `STALE_MARKET_DATA`, `INSTRUMENT_METADATA_STALE`, `RISK_LIMIT_EXCEEDED`, `RESERVATION_CONFLICT`, `ORDER_STATE_UNKNOWN`, `RECONCILIATION_REQUIRED`, `BROKER_RATE_LIMITED`, `BROKER_SESSION_EXPIRED`, `VALIDATION_FAILED` and `DEPENDENCY_UNAVAILABLE`.

Include safe message, correlation ID, retryability, field-level validation details and current state version. Do not include credentials, tokens, private broker payload fields or stack traces in user-facing responses.

## 12.5 Concurrency and optimistic locking

Mutation APIs require `expected_version` or equivalent optimistic concurrency. Conflicting commands return a conflict and current version. Critical risk reservations require database transaction/isolation semantics and unique constraints; frontend disablement is insufficient.

## 12.6 Realtime channel

WebSocket/SSE events are read-only UI projections with server-authorized topics. They are not an order command channel. Verify operator access on connect and subscription; enforce per-user rate limits and drop/resync behavior. The UI can request a snapshot after reconnect and compare sequence numbers.

## 12.7 API security controls

JWT signature/issuer/audience/time validation, CSRF protections for cookie-based sessions, origin/CORS allowlists, request size limits, schema validation, input normalization, rate limiting, audit of privileged commands and secret redaction. Separate read scope from execution-write scope. Require step-up auth for live activation, credential replacement and global kill reset.


---

<!-- Source document: 13-AI-Gateway-and-Agent-Governance.md -->

# 13. AI Gateway and Agent Governance

## 13.1 Supported initial providers

Initial model-provider connectors are OpenAI ChatGPT and Google Gemini. Each is integrated behind a provider-neutral AI Model Gateway. Provider API keys are stored in a secret manager and never passed to strategies or browser clients.

## 13.2 Permitted responsibilities

AI may assist with:

- natural-language interpretation of validated market and macro context;
- structured regime/market briefings with source references;
- chart-context narrative annotations where the input data is available and time-stamped;
- research literature/code review support and strategy documentation;
- anomaly explanation and operational diagnostic summaries;
- post-mission debrief and natural-language analytics explanations;
- operator queries over authorized platform data, through read-only tools.

AI must not be the sole source for live price, instrument metadata, account state, position state, execution confirmation or risk calculation.

## 13.3 Forbidden permissions

By default, model tools cannot:

- access Capital.com credentials or tokens;
- call broker order, amend, cancel, close or account-write endpoints;
- directly write to OMS, EMS, risk policy, authorization or account mode;
- modify position protection without deterministic ITME + risk authorization;
- activate, deploy or promote a strategy to LIVE;
- change risk ceilings, kill-switch reset state or environment routing;
- invoke arbitrary shell, unrestricted network or production database tools.

Any future exception requires a dedicated ADR, threat model and owner approval. The default is no exception.

## 13.4 AI Gateway responsibilities

The subsystem inventory includes an **AI Agent Registry**, **Agent Lifecycle Manager**, **Model Registry**, **Model Versioning**, **Inference Gateway**, **Context Manager**, **Agent Communication Protocol**, **Tool/Function Permission System**, **AI Decision Logging**, **AI Evaluation Framework**, **Model Drift Monitoring**, **Human Approval Workflow** and **AI Safety/Risk Guardrails**. These are logical capabilities; they need not be separate services in the initial deployment.

- Provider/model registry, provider health and capability declarations.
- Request templates, prompt versions and bounded context assembly.
- Schema-constrained output validation and semantic validation.
- Timeout, retry, token/context budget, rate limit and cost budget.
- Provider routing/fallback with clear model identity and version.
- Refusal/incomplete/error handling and safe fallback.
- PII/secrets redaction and data classification policy.
- Full audit of input references, output, provider/model, latency and schema version.
- Evaluation harness for factuality, consistency, refusal, robustness and domain-specific usefulness.

## 13.5 Structured advisory output

Example:

```json
{
  "assessment_id": "uuid",
  "as_of": "ISO-8601",
  "instrument_id": "canonical-id",
  "regime_hypothesis": "SIDEWAYS_CONSOLIDATION",
  "observations": [
    {"claim": "...", "evidence_refs": ["market-event-id"], "confidence": 0.0}
  ],
  "risks": ["..."],
  "uncertainties": ["..."],
  "recommended_review": "NO_CHANGE",
  "disclaimer": "Advisory only; not execution authority."
}
```

Schema validity is not factual validity. Reject unknown evidence IDs, stale timestamps, unsupported instrument references or outputs that attempt to smuggle commands into advisory fields. UI must label AI-generated text and link it to input evidence.

## 13.6 Model routing and resilience

Use task-based routing with model allowlists, cost/time budgets and fallback policy. If one provider fails, either route to an approved alternate model with an explicit provenance marker or continue without AI. A model outage must not block deterministic OMS, risk, reconciliation or ITME.

## 13.7 Evaluation and governance

Before release, curate benchmark cases for stale data, contradictory evidence, false certainty, prompt injection, refusal, malformed JSON, unavailable data, account confusion and attempts to request unauthorized actions. Track schema compliance, factual evidence citation, calibration, latency, cost and operator usefulness. Model/version changes require regression evaluation and change record.

## 13.8 Prompt injection and untrusted content

Market news, web pages, uploaded strategy code, broker text and user-generated content are untrusted data. Treat them as data, not privileged instructions. The model receives only the minimum content necessary, no secrets and no control-plane credentials. Tool allowlists must be enforced outside the model. Outputs are parsed as data and independently authorized.

## 13.9 AI audit

Record provider/model/deployment, request purpose, prompt/template hash, structured input references, input redaction manifest, schema version, raw and parsed response as policy permits, refusal/incomplete/error, output validator result, latency, token/cost metadata and downstream use. AI logs must not leak secrets or sensitive account identifiers.


## 13.10 Provider contract references

- OpenAI Structured Outputs: <https://developers.openai.com/api/docs/guides/structured-outputs>. Schema-constrained output improves syntactic adherence but does not replace semantic/evidence validation; handle refusal, incomplete responses, timeout and API errors.
- Gemini structured outputs: <https://ai.google.dev/gemini-api/docs/structured-output>. Validate the exact supported JSON Schema subset and model behavior for the pinned API/model version.

Provider behavior changes; pin model/API versions where available and rerun the AI evaluation set before a provider/model rollout.


---

<!-- Source document: 14-Security-and-Code-Isolation.md -->

# 14. Security and Code Isolation

## 14.1 Security objectives

Protect capital, credentials, operator identity, strategy IP, customer/account data, market-data integrity, deployment integrity and audit evidence. Assume internet-facing endpoints, third-party API failure, compromised dependencies, malicious strategy packages and prompt injection attempts.

## 14.2 Identity and authority

- Human users and service workloads have separate identities.
- Use least-privilege roles and resource-scoped capabilities.
- Enforce authorization on the server, not only in the UI.
- Require MFA/step-up verification for secrets, LIVE permission, global kill reset and policy changes.
- Separate environment access, e.g. development, test, DEMO and LIVE.
- Service-to-service identity must be short-lived and workload-bound.
- Revoke sessions/tokens after role change or account/authorization revocation.

## 14.3 Secrets management

Broker API keys, passwords, session tokens, AI keys, database credentials and signing keys live in a managed secret store. Use per-environment paths, narrow workload identity, rotation metadata and access logging. Do not commit `.env`, credentials, private account data or live trade logs. Redact headers, request bodies and exceptions. Secret access itself is audited.

## 14.4 Broker adapter isolation

The broker execution adapter is the only component permitted to access broker order-write credentials. Strategy workers, AI gateway, UI and analytics have no route to the write endpoint or credentials. Enforce this with network egress policy, separate workload identity, secret permissions, firewall rules and API service boundaries, not code convention alone.

## 14.5 Strategy/indicator sandbox

User-authored and imported code executes in an isolated worker:

- unprivileged user, read-only base image and ephemeral workspace;
- CPU, memory, process, file, execution-time and output quotas;
- no host mounts, Docker socket, kernel capabilities or privilege escalation;
- deny outbound network by default; approved data access through a controlled proxy/API;
- no broker, AI, cloud admin, production DB or secret access;
- dependency lock, package allowlist, vulnerability/license scan;
- signed/versioned artifact and reproducible environment;
- killable worker with cleanup and telemetry.

A separate runtime from development editor and trading engine prevents a code edit from changing the strategy currently supervising a live position.

## 14.6 Application security

TLS in transit, encryption at rest, secure cookies, CSRF protection, CSP, XSS defense, CORS allowlist, SQL parameterization, schema validation, upload scanning, SSRF protections, rate limits, secure headers and dependency/container scanning. Admin functions use separate permissions and audit trail.

## 14.7 Supply-chain governance

Pin dependencies with hashes; maintain SBOM; scan vulnerabilities, licenses and provenance; sign build artifacts; protect main branch; use reviewed pull requests, CODEOWNERS and required CI; pin GitHub Actions by immutable SHA where appropriate. No unreviewed package or copied upstream trading code is allowed in the critical path.

## 14.8 Threat model summary

| Threat | Control |
|---|---|
| Credential theft | Secret vault, least privilege, rotation, redaction |
| Strategy malicious code | Sandbox, no secrets/network, resource isolation |
| AI prompt injection | Untrusted data separation, tool allowlist, no execution permission |
| Unauthorized LIVE order | Explicit account-bound authorization, mode gate, risk gate, broker adapter policy |
| Duplicate order | Durable intent, idempotency, UNKNOWN reconciliation |
| Market data manipulation/staleness | Source checks, quote validation, freshness and anomaly detection |
| Operator account confusion | Broker-returned verification and unmistakable LIVE posture |
| Audit alteration | Append-only event journal, hashes, external checkpoints, immutable backup |
| Dependency compromise | Lockfile, SBOM, signature, vulnerability/license checks |
| Frontend/API abuse | Server authorization, CSRF/CORS, rate limits and audit |

## 14.9 Incident response

Prepare playbooks for leaked credentials, suspected unauthorized order, broker mismatch, corrupted audit chain, compromised strategy, AI misuse, database outage and deployment compromise. The first action is to disable new exposure and preserve evidence; position actions follow pre-approved incident policy and broker capabilities. Do not delete logs or attempt ad hoc reconciliation without an auditable case.

## 14.10 Security release gate

LIVE release requires threat model review, penetration testing of auth/authorization and broker-write boundary, secrets scanning, dependency/SBOM review, sandbox escape review, audit integrity test, backup restore test, operator recovery rehearsal and evidence that no non-execution component can invoke broker order writes.


---

<!-- Source document: 15-Command-Workstation-and-UX.md -->

# 15. Command Workstation and User Experience

## 15.1 Four operational hubs

The cockpit navigation uses the four-hub plan from the Full-System Development Plan. The four hubs are a user experience abstraction over the seven technical domains.

### Airbase Command

- Global top command bar with platform lifecycle, trading mode, broker environment, selected account and unmistakable LIVE warning.
- Account equity, balance, available/free margin, used margin, open positions and working orders.
- Strategy mission queue, mission status, ITME position cards and active alerts.
- Workspace presets and quick navigation.
- Global kill switch always reachable, with confirm and incident-state feedback.

### Airbase Intelligence

- Market watchlist, instrument search and canonical instrument identity.
- Live quote with freshness state, bid/ask, spread and feed health.
- Regime, volatility, liquidity, correlation and macro/event risk views.
- Multi-chart workstation with 1x1, 2x1 and 2x2 layouts, custom timeframes, indicators and synchronized cursors where supported.
- Persistent drawings: trendlines, horizontal levels, Fibonacci retracements and risk/reward overlays.
- Workspace JSON import/export with schema validation.
- AI-generated narrative clearly labelled and linked to source evidence.

### Airbase Fleet

- Strategy and indicator library.
- Quantitative Studio (editor, validation, backtests, simulation and paper evidence).
- Strategy lifecycle board, version hashes, dependencies and promotion gates.
- Strategy agent/fleet health, resource use, error and circuit breaker controls.
- Performance attribution by strategy, instrument, regime and session.

### Airbase Defense

- Four-level risk authority and headroom visualization.
- Atomic reservation ledger and risk decision reasons.
- OMS/EMS order state, broker connection and reconciliation resolver.
- Broker DEMO/LIVE credential connector, selected account, verification and authorization workflow.
- ITME management console and Black Box reconstruction explorer.
- Global/per-strategy kill switches, alerting, operational health and incident history.
- Engineering documentation/operator manual workbench.

## 15.2 Top command bar must separate three statuses

Show three independent elements:

1. Platform lifecycle (`OFFLINE`, `STARTING`, `READY`, `MANAGING`, `TRADING`, `DEGRADED`, etc.).
2. Trading mode (`SURVEILLANCE`, `SIMULATION`, `PAPER_OPERATIONS`, `ASSISTED`, `AUTONOMOUS`).
3. Broker environment/account (`DISCONNECTED`, `DEMO`, `LIVE`) plus authorization status (`NOT_AUTHORIZED`, `AUTHORIZED`, `EXPIRED`, `REVOKED`).

Never display only “LIVE” without the selected account/environment, permission and trading-mode context.

## 15.3 Live-state visual language

Use semantic, consistent color: neutral surfaces; cyan for active telemetry; green only for broker-confirmed success; amber for stale/advisory/degraded; red for risk block/kill/emergency; LIVE status should be high-contrast and text-labelled. Do not communicate critical state using color alone; pair icon/text and accessible contrast. Avoid decorative blinking indicators.

## 15.4 Numeric display discipline

Use monospaced/tabular numerals for prices, ticks, size, margin, latency and P&L. Show currency and units. Distinguish quote bid/ask, mid, fill, unrealized and realized P&L. Every financial quantity should expose freshness/as-of context. Avoid animated jitter that hides precision.

## 15.5 Position cards and actions

Each open-position card shows instrument, side, broker-confirmed size, average entry, current bid/ask, unrealized P&L, margin, stop/target, protection status, strategy/mission, ITME state, health/risk indicators and last broker sync. Actions (HOLD, LOCK_BREAKEVEN, TRAIL_STOP, PARTIAL_SECURE, EXIT_PROTECT_GAINS) are visible as status/decision labels; user actions require explicit confirmation and current server-side validation.

Do not make “protected” green unless broker confirmation proves the protection is accepted and still attached. Distinguish `REQUESTED`, `PENDING`, `BROKER_CONFIRMED`, `REJECTED`, `UNKNOWN`.

## 15.6 Notification and audio system

Separate notification categories:

- signal/opportunity generated;
- trade intent blocked/approved;
- order submitted/acknowledged/rejected;
- fill/partial fill/cancel/close confirmed;
- position opened/closed and ITME protective adjustment;
- broker disconnect/session expiry;
- stale/missing market data;
- risk threshold/circuit breaker/kill switch;
- system degraded/recovery/backup failure.

Audio alerts distinguish **signal generated**, **order accepted**, and **execution confirmed**. Sound is an attention aid, not execution evidence. Every notification has severity, timestamp, source, correlation/mission reference, acknowledgement policy and deduplication key. Provide mute schedules and user preference without suppressing critical security/risk alerts.

## 15.7 Guided onboarding and contextual help

Tooltips explain risk calculations, regime states, order lifecycle, stop constraints, promotion gates and LIVE warnings. Guided onboarding leads through account connection, DEMO selection, instrument discovery, market data validation, workspace configuration and demo-only run. It must not ask for live permission as part of ordinary onboarding.

## 15.8 Accessibility and resilience

Keyboard navigation, screen-reader labels, high contrast, focus states, responsive workspace layout and reduced-motion setting. Streaming UI must degrade gracefully to polling/read snapshots and show last-update age. A disconnected UI never implies that the backend has stopped managing positions.


---

<!-- Source document: 16-Deployment-Observability-and-Recovery.md -->

# 16. Deployment, Observability and Recovery

## 16.1 Environment topology

Maintain distinct environments for local development, automated test, staging/DEMO and LIVE. LIVE must use separate database, secrets, service identity, account mapping, network policy and release approval. Do not use production broker credentials in local development or CI.

## 16.2 Initial deployment recommendation

- Web workstation / static frontend deployment.
- Authenticated API backend.
- Trading/OMS/ITME worker with tightly scoped identity.
- Market-data ingestion worker.
- Strategy sandbox workers in an isolated compute boundary.
- PostgreSQL managed database with backups and point-in-time recovery where available.
- Secret manager and KMS-managed encryption.
- Object storage for immutable artifacts, backtests, audit exports and backup copies.
- Monitoring/logging/tracing and alert manager.

Cloud SQL PostgreSQL and Firebase Auth are named in the development baseline; neither provisioning nor production integration is verified by the source files or uploaded bootstrap. Provider-neutral contracts should be retained until actual service setup is confirmed.

## 16.3 Configuration and release

Environment configuration is versioned, validated and separated from secrets. Deploy an immutable image/artifact tied to Git commit SHA, dependency lock, SBOM and configuration version. Use health/readiness checks, gradual rollout where applicable and rollback to a previously approved immutable build. Do not auto-deploy on arbitrary branch pushes to LIVE.

## 16.4 Observability

**Metrics:** feed freshness, stream reconnects, event lag, queue depth, worker heartbeat, API response latency, broker session age, broker API errors/rate-limit responses, order stage latency, UNKNOWN order count/age, reconciliation drift, reserved risk, exposure/margin headroom, ITME evaluation age, strategy failures, kill-switch status and database health.

**Logs:** structured logs with correlation/causation IDs and redaction. Never log secrets or raw tokens. Keep financial event records in the audit ledger, not only text logs.

**Traces:** span across market event, strategy, risk, reservation, OMS, broker adapter, broker response and reconciliation. Use trace sampling carefully; all financial commands still have durable audit records.

**Alerts:** alert on stale market feed, broker disconnect, order UNKNOWN, reconciliation mismatch, unprotected position, risk lockout, daily loss threshold, event lag, DB failover, clock skew and backup/restore failure.

## 16.5 Service-level objectives

Define SLOs only after baseline measurements on selected hosting and broker endpoints. Candidate measurements: p50/p95/p99 latency for data-to-decision and order round trip; data freshness by instrument; uptime; time-to-reconcile; protection confirmation latency; recovery time; recovery point; audit verification. Do not specify unvalidated microsecond HFT targets.

## 16.6 Startup readiness probes

A process can be alive but not READY. Readiness requires database migrations compatible, persistent event processing healthy, broker environment/account verified, session valid, instrument metadata current, market data fresh, reconciliation acceptable, risk policy loaded, no active global kill, and no expired required authorization. Strategy or UI outages need not necessarily block already-open position supervision; define dependency criticality explicitly.

## 16.7 Recovery and disaster recovery

Runbooks must cover process restart, DB failover, corrupted projection rebuild, broker reconnect, credential rotation, market data gap fill, event replay and restore from backup. Recovered services remain in RECOVERING until state is reconciled. Never re-enable new orders merely because a process health check is green.

Backup objectives (RPO/RTO) and retention must be approved and tested. Perform scheduled restore tests to an isolated environment; record evidence and verify Black Box chain integrity after restore.

## 16.8 Offline/resource management

Resource-saving OFFLINE must stop or suspend the explicitly identified workers and subscriptions. If positions exist, default to MANAGE_ONLY unless operator chooses a verified protection handoff or accepts FULL_OFFLINE warning. Display which services stop and what remains active. The backend enforces this state; client-side toggles do not control background workers by themselves.


---

<!-- Source document: 17-Verification-and-Release-Gates.md -->

# 17. Verification Strategy and Release Gates

## 17.1 Test pyramid

- Unit tests for financial arithmetic, validators, indicators, state machines, risk decisions and deterministic policy.
- Property-based tests for decimal sizing, rounding, state transitions, idempotency and invariants.
- Contract tests for Capital.com adapter, AI providers, identity and persistence boundaries.
- Integration tests for outbox/inbox, reservation transaction, OMS/EMS, ITME and reconciliation.
- Replay tests for deterministic reconstruction from event journal.
- End-to-end DEMO tests for account discovery, strategy proposal, risk, orders, fills and closures.
- Fault-injection tests for timeouts, duplicates, dropped events, stale data, session loss, process restarts and DB outage.
- Security tests for authorization bypass, credential access, sandbox isolation and AI prompt injection.
- Performance/load tests for quote throughput, concurrent strategies, queue backlog, order latency and risk transaction contention.

## 17.2 Critical invariants to test

1. SURVEILLANCE, SIMULATION and PAPER_OPERATIONS cannot invoke broker write endpoints.
2. A strategy cannot access broker credentials or call OMS directly.
3. ChatGPT/Gemini cannot submit/amend/cancel/close broker orders or mutate authorization/risk limits.
4. No trade is submitted without a fresh quote, valid instrument metadata, risk approval, unexpired reservation and correct account/mode authorization.
5. Same idempotency key never creates duplicate local order intent.
6. A broker timeout after send creates UNKNOWN and triggers reconciliation, not resubmission.
7. Repeated/reordered events do not double-apply fills or risk commits.
8. Risk reservations cannot over-allocate capacity under concurrency.
9. Partial fills update position/reservation/ITME correctly.
10. Broker state is reconciled before restart re-enables new exposure.
11. A LIVE account connection alone does not authorize LIVE order writes.
12. Authorization expiry/revocation blocks new entries without silently orphaning existing positions.
13. Hash-chain alteration is detected; correction events preserve original evidence.
14. Stale/missing/invalid price blocks entry and unsafe amendments.
15. OFFLINE state communicates and enforces actual management shutdown/handoff.

## 17.3 Suggested quality gates

- Type checks, lint/format and static analysis pass.
- All required tests pass on the exact commit.
- Database migration and rollback/recovery tests pass.
- Dependency, license, vulnerability and secret scans pass.
- No unresolved critical/high security issue in critical-path components.
- Broker conformance contract suite passes against DEMO.
- Deterministic replay and Black Box verification pass.
- Observability dashboards and critical alerts are operational.
- Backup restore and recovery rehearsal complete.
- Release artifact, SBOM, config version and commit SHA are recorded.

## 17.4 Release Gate A — Architecture and contracts

Approved domain map, ADRs, risk model, API contracts, event schema, account/environment model and failure behaviors. No broker writes enabled.

## 17.5 Release Gate B — Core deterministic platform

Identity, lifecycle, event journal/outbox, relational schema, configuration, market data contracts, risk engine, OMS state machine, idempotency and Black Box unit/integration tests.

## 17.6 Release Gate C — DEMO integration

Capital.com DEMO adapter conformance, protected account discovery, operator account selection, instrument discovery, live quote/historical sync, session recovery and reconciliation. DEMO write testing only after owner-approved test scope and risk controls.

## 17.7 Release Gate D — Strategy/ITME and research

Isolated strategy runtime, indicator/strategy libraries, backtesting, walk-forward, paper operations, ITME lifecycle, partial close/protective management and all critical invariants pass.

## 17.8 Release Gate E — Operational hardening

Security review, load/fault tests, backup/restore, dashboards, alerts, runbooks, access review, disaster recovery and operator training.

## 17.9 Release Gate F — LIVE activation

Requires all previous gates plus independent owner approval, verified LIVE account, exact environment isolation, approved numeric risk limits, strategy promotion evidence, explicit account-scoped live authorization, emergency stop procedure, small controlled rollout plan, live monitoring and post-release review. Gate F is not passed by this documentation package.

## 17.10 Evidence standard

For every gate, store exact Git commit SHA, CI run identifiers, test report, build/SBOM artifact, config hash, broker capability snapshot, signed owner approval (where required) and unresolved issue list. Do not say “green CI” unless a current run for the exact release commit is verified.

---

<!-- Source document: 18-Implementation-Roadmap-and-Continuity.md -->

# 18. Implementation Roadmap and Continuity Plan

## 18.1 Delivery approach

Implement in dependency order. Do not build speculative strategy complexity before deterministic execution and safety foundations exist. Deliver small vertical slices with contract tests and observable outcomes. Keep the codebase modular; do not turn every conceptual wing/squadron into an independently deployed service.

## 18.2 Phase 0 — Baseline and repository protection

- Confirm repository URL, active branch, latest PR heads and commit ancestry.
- Protect `main`; require pull requests, CI and CODEOWNERS review for critical modules.
- Inventory current source, prototype and dependencies; identify already implemented components.
- Pin runtime/dependencies and create reproducible test environment.
- Record current CI truth and unresolved failures for the exact head commit.
- Establish ADR, requirements traceability, changelog and release artifact conventions.

**Exit:** exact repository head identified; branch protection and CI required; no unknown unreviewed critical PR merge.

## 18.3 Phase 1 — Deterministic core and persistence

- Domain models, decimal/clock conventions and schema versioning.
- PostgreSQL migrations, repository boundaries and audit/outbox/inbox.
- Platform lifecycle and operating-mode policy.
- Identity/RBAC adapter and service principals.
- Risk authority/reservation ledger and kill-switch persistence.
- OMS state machine, idempotency and UNKNOWN behavior.
- Black Box hash chain/correction events.

**Exit:** deterministic unit/property/integration tests and replayable events; no broker order writes.

## 18.4 Phase 2 — DEMO-only broker and protected workspace

- Deploy the DEMO-only API and operator workspace.
- Implement Capital.com authentication/session handling in DEMO.
- Protected broker account discovery; operator selection and backend verification.
- Instrument master discovery; market stream and history sync.
- Account snapshots, session health, broker capabilities and reconciliation.
- Verify no path from test/PAPER modes to broker write endpoints.

**Exit:** the operator-selected Capital.com DEMO account is confirmed by broker-returned state; read-only flows and recovery tests pass.

## 18.5 Phase 3 — DEMO execution lifecycle

- Only after Phase 2 passes: create order requests in DEMO with approved test limits.
- Complete create/amend/cancel/partial-fill/timeout/UNKNOWN/reconciliation flows.
- Verify ITME entry-to-exit lifecycle and broker-confirmed protection.
- Test global/per-strategy kill switches and reservation concurrency.

**Exit:** all DEMO execution invariants and fault tests pass.

## 18.6 Phase 4 — Research and strategy fleet

- Indicator/strategy registries and versioned SDK.
- Isolated Quant Studio sandbox.
- Backtest/replay, realistic cost model, walk-forward and validation reports.
- Paper Operations with live quotes and isolated virtual ledger.
- Strategy lifecycle/promotion gates and fleet telemetry.

**Exit:** strategy artifact, evidence and run can be reproduced; no path to LIVE without owner-approved gate.

## 18.7 Phase 5 — AI advisory

- Add ChatGPT and Gemini provider adapters under AI Gateway.
- Structured outputs, prompt/version governance, evidence references and evaluation set.
- Read-only platform tools, no execution tools.
- Test provider outage, refusal, malformed and adversarial outputs.

**Exit:** AI provider failures cannot affect critical trading path; all outputs are schema-validated and auditable.

## 18.8 Phase 6 — Operations hardening

- Monitoring/alerts, backup/restore, security tests, incident response.
- Load/fault tests with measured latency and queue capacity.
- Rehearse MANAGE_ONLY and FULL_OFFLINE, broker reconnect and disaster recovery.
- Close release blocker findings.

**Exit:** Gate E evidence package approved.

## 18.9 Phase 7 — LIVE readiness decision

- Verify production API, actual account, all instrument constraints and current broker spec.
- Owner approves numeric risk budget and authorized strategy universe.
- Verify LIVE authorization, environment segregation and secret path.
- Complete controlled canary plan, monitoring and roll-back/kill procedure.
- Release Gate F reviewed independently and signed off.

**Exit:** explicit owner decision. LIVE remains disabled if any requirement is unresolved.

## 18.10 Current continuity point

The source conversation's latest agreed engineering direction is to integrate dependencies in order, deploy a DEMO-only API/workspace, execute protected broker discovery and verify the operator-selected Capital.com account before progressing to execution capability. This package aligns with that handoff.

The uploaded `airbase-os-bootstrap.zip` is a 0.1.0 local prototype. Its README explicitly disclaims production readiness and real-money use. It has a minimal lifecycle, simulated broker, fail-closed risk check, SQLite adapter and idempotent order-intent slice; no Capital.com adapter, live authorization, full strategy runtime, production PostgreSQL or finished frontend is present. Six included unit tests passed in the inspected local environment. This is a local archive test result, not GitHub CI evidence.

## 18.11 Immediate next engineering actions

1. Verify exact current GitHub repository/head and PR/CI status before any merge; do not infer from prior summaries.
2. Preserve and protect current work with a known-green baseline commit and required CI.
3. Reconcile/implement dependency chain on the exact head; close only PRs proven obsolete or superseded, and only after reviewing diff/commit ancestry.
4. Complete DEMO-only API/workspace deployment with no live secret or order-write path.
5. Implement secure broker credential storage and DEMO account discovery; ask the operator to select the target account, then verify it again server-side.
6. Persist account/capability snapshot and test market read-only feed/history sync/reconciliation.
7. Proceed to DEMO order lifecycle only after these checks and test gate sign-off.

No asynchronous/background work is implied by this roadmap; each step must be executed and evidence produced in a current engineering session.


---

<!-- Source document: 19-ADR-Register.md -->

# 19. Architecture Decision Record Register

This is the consolidated ADR register. Decisions labelled **PROPOSED** require owner approval; approved source-baseline decisions are identified separately. Detailed ADR files can be split out when a decision is accepted.

| ADR | Title | Status | Decision / rationale |
|---|---|---|---|
| ADR-001 | Seven architectural domains | APPROVED BASELINE | Retain the seven domains from the approved High-Level System Architecture. |
| ADR-002 | Four operational cockpit hubs | APPROVED BASELINE | Use Command, Intelligence, Fleet and Defense as UX navigation, not a new service decomposition. |
| ADR-003 | Wings/squadrons are organizational abstractions | APPROVED SOURCE POSITION | Six wings/twenty squadrons remain a proposed ownership taxonomy, not physical deployment units. |
| ADR-004 | Modular monolith first | PROPOSED / STRONGLY RECOMMENDED | Typed bounded contexts and event contracts; extract services only where measured need justifies it. |
| ADR-005 | Deterministic risk independent of AI | APPROVED BASELINE | AI cannot bypass risk, order, authorization or account controls. |
| ADR-006 | Five operating modes | APPROVED SOURCE BASELINE | SURVEILLANCE, SIMULATION, PAPER_OPERATIONS, ASSISTED, AUTONOMOUS; reconcile legacy three-mode labels as interactions. |
| ADR-007 | Account environment independent from mode | PROPOSED | DEMO/LIVE is orthogonal; server-side policy binds actual environment. |
| ADR-008 | Broker state is authoritative | APPROVED SOURCE BASELINE | Internal order/position state is a reconciled projection. |
| ADR-009 | OMS UNKNOWN state and no blind retry | APPROVED SOURCE BASELINE | Any uncertain submission is reconciled before retry. |
| ADR-010 | Atomic risk reservations | APPROVED DEVELOPMENT PLAN | Reserve capacity atomically against canonical plan hash before broker submission. |
| ADR-011 | Append-only Black Box and corrections | APPROVED/REQUIRED | Corrections append; historical events are not silently mutated. |
| ADR-012 | ChatGPT and Gemini via AI Gateway | APPROVED INITIAL REQUIREMENT | Provider adapters are interchangeable; advisory-only permissions. |
| ADR-013 | PostgreSQL as transactional store | TARGET BASELINE | Cloud SQL PostgreSQL in development plan; actual provider/provisioning must be verified. |
| ADR-014 | Firebase/OIDC identity abstraction | PROPOSED | Firebase Auth named in plan, but keep OIDC boundary until actual provider is confirmed. |
| ADR-015 | Python-first backend; Rust only for measured hot paths | PROPOSED BASELINE | Quant ecosystem and backend cohesion outweigh premature native rewrite. |
| ADR-016 | Frontend build framework selection | PENDING | Master Technical Specification names Next.js; Product Vision proposes Vite/React. Inspect current repo and decide using ADR comparison before changing framework. |
| ADR-017 | Indicator and strategy library | APPROVED SOURCE REQUIREMENT | Reusable, versioned, testable libraries and isolated user-code execution. |
| ADR-018 | Separate development environment from trading runtime | APPROVED SOURCE REQUIREMENT | A code edit cannot mutate the artifact managing an open live position. |
| ADR-019 | Lifecycle OFFLINE behavior | APPROVED SOURCE REQUIREMENT | OFFLINE stops platform operations; broker-held positions may remain and are not managed unless handoff/manager remains active. |
| ADR-020 | Live credentials do not authorize execution | APPROVED SOURCE REQUIREMENT | Separate explicit account-bound authorization and conspicuous real-money confirmation. |
| ADR-021 | Paper Operations uses genuine quotes | APPROVED DEVELOPMENT PLAN | Live broker prices + virtual ledger; broker order-write methods inaccessible. |
| ADR-022 | SIMULATION uses historical/replay data | APPROVED DEVELOPMENT PLAN | Reproducible history and execution model; no synthetic live quotes. |
| ADR-023 | Strategy 16-state lifecycle labels | PENDING OWNER APPROVAL | Source calls for 16 states but only partially enumerates; proposed list in doc 04. |
| ADR-024 | Risk hierarchy naming | APPROVED RECONCILIATION | Normalize as Platform/System, Portfolio/Account, Strategy/Mission, Trade/Order. |
| ADR-025 | Broker adapter capability manifest | PROPOSED | Instrument/order support discovered and verified per broker account/product. |
| ADR-026 | Time-series engine choice | PENDING | Compare PostgreSQL partitioning/Timescale against workload; avoid additional datastore until measured. |
| ADR-027 | Event transport | PROPOSED | Start with in-process bus + transactional DB outbox; assess NATS/Kafka later. |
| ADR-028 | Rust for hot paths | PENDING | Require profiling benchmark and maintenance/security review first. |
| ADR-029 | Live activation gate | APPROVED SOURCE REQUIREMENT | Gate F requires all prior gates, broker conformance, account verification, risk approval and owner sign-off. |
| ADR-030 | MANAGE_ONLY shutdown posture | PROPOSED / SAFETY DEFAULT | Prefer maintaining ITME/reconciliation for open positions while stopping new entries. |

## ADR template

For each new or revised ADR record:

- **ID / title / date / owner / status**
- **Context and problem statement**
- **Options considered**
- **Decision and rationale**
- **Consequences and trade-offs**
- **Security / financial-risk implications**
- **Performance / operability implications**
- **Affected domain contracts, schema and APIs**
- **Migration / rollout / rollback plan**
- **Validation evidence and approver**


---

<!-- Source document: 20-Reverse-Engineering-and-Reference-Review.md -->

# 20. Reverse-Engineering and Reference Review

**Review scope:** public architecture/documentation and repository metadata; not a full forensic audit of every upstream source file or commit.  
**Review date:** 23 December 2026.  
**Policy:** learn patterns and trade-offs; do not copy code without exact revision, license review, attribution and legal approval.

## 20.1 NautilusTrader

Reference: <https://nautilustrader.io/docs/latest/concepts/architecture/>  
Adapters: <https://nautilustrader.io/docs/latest/concepts/adapters/>  
Repository: <https://github.com/nautechsystems/nautilus_trader>

**Patterns worth studying:** domain-driven trading architecture, event-driven kernel/message bus, normalized market/execution events, pub/sub plus request/response, ports/adapters, clear strategy/data/execution boundaries and explicit crash/recovery concepts. The adapter architecture illustrates the value of separating provider-specific HTTP/WebSocket behavior from domain events.

**Airbase adaptation:** use bounded contexts and typed events, keep strategy logic independent of Capital.com protocol, make market data and execution adapters replaceable, and persist event causality. Avoid importing a large engine wholesale before confirming performance, operational complexity and suitability for the CFD broker's semantics.

**License note:** public repository is identified as LGPL-3.0 in the reviewed metadata. Legal review is required before linking/copying/embedding code; architecture inspiration alone does not grant a right to copy implementation.

## 20.2 QuantConnect LEAN

Reference: <https://github.com/QuantConnect/Lean>

**Patterns worth studying:** modular algorithm engine, pluggable data/brokerage components, unified event flow and the separation between algorithm logic and brokerage-specific integration. LEAN is a mature reference for quant engine decomposition, event scheduling and backtest/live abstraction.

**Airbase adaptation:** adopt the general adapter and algorithm-hosting principles, not necessarily its complete runtime. Reconcile CFD-specific margin, financing, quote, stop-distance and broker position semantics rather than assuming exchange-equity semantics.

**License note:** repository metadata identifies Apache-2.0 in the reviewed source. Preserve attribution and license notices if any code is actually reused; verify the exact pinned revision and third-party dependencies.

## 20.3 Freqtrade

Reference: <https://www.freqtrade.io/en/stable/>  
Repository: <https://github.com/freqtrade/freqtrade>

**Patterns worth studying:** Python strategy interface, dry-run workflow, backtesting, hyperparameter/configuration handling, protections and operational separation between simulated and live trading. The public docs provide practical strategy workflow examples.

**Airbase adaptation:** use strategy lifecycle and dry-run ideas to inform library workflow and PAPER/DEMO controls. The Airbase execution model remains centrally governed by its risk engine, reservations, OMS, ITME and broker reconciliation; a strategy must not gain direct trading authority.

**License note:** reviewed project metadata identifies GPL-3.0-only. Do not copy or derive a proprietary integrated component without legal evaluation of copyleft obligations.

## 20.4 Backtrader

Reference: <https://backtrader.readthedocs.io/en/latest/advanced/architecture/overview.html>  
Repository: <https://github.com/mementum/backtrader>

**Patterns worth studying:** data feeds, strategy, indicators, broker simulator, analyzers and event/callback separation. This decomposition is useful for a small and testable research/backtest engine.

**Airbase adaptation:** use separate interfaces for feeds, indicators, strategies, execution simulation and analytics. Add realistic bid/ask, financing, margin, partial fill and broker-specific constraints missing from generic backtesting abstractions where needed.

**License note:** reviewed repository metadata identifies GPL-3.0. Treat code reuse as a legal decision, not a shortcut.

## 20.5 Cross-project synthesis

| Concern | Reference pattern | Airbase design consequence |
|---|---|---|
| Event-driven core | NautilusTrader / LEAN | Typed domain events, outbox/inbox, causal IDs and replay |
| Broker abstraction | NautilusTrader / LEAN | Capability-declared ports; provider adapter owns translation |
| Strategy extensibility | LEAN / Freqtrade | Versioned contract and lifecycle-managed strategy packages |
| Dry run / simulation | Freqtrade / Backtrader | Paper and SIM are physically separated from broker writes |
| Indicators/data feeds | Backtrader / LEAN | Reusable library with warm-up and data-quality metadata |
| Risk and failure safety | Airbase-specific synthesis | Independent four-level risk authority, atomic reservations, UNKNOWN state, ITME and reconciliation |

## 20.6 Reverse-engineering method for future work

For every subsystem studied, record:

1. Project URL and exact commit/tag/release inspected.
2. License and dependency/license implications.
3. Target subsystem and architecture responsibility.
4. Public interfaces, state machines, event flow and data model observed.
5. Test strategy and known edge cases.
6. Performance and operational trade-offs.
7. What is reused conceptually versus copied as code.
8. Airbase adaptation and affected ADRs.
9. Conformance tests that prove the adaptation works.

Before copying any implementation, scan license, copyright notices, dependencies and provenance. Keep an upstream attribution file and isolate any reused source in a module with compatible license obligations. Prefer clean-room reimplementation of interface behavior where that is appropriate and legally reviewed.

## 20.7 What not to copy blindly

- A full multi-broker or exchange execution engine when initial integration is one CFD provider.
- Assumptions about exchange order books, centralized clearing, exchange timestamps or market impact that do not apply to a broker CFD feed.
- Strategy optimization settings that overfit historical data.
- Generic backtest fill models without bid/ask, funding, margin and stop-gap behavior.
- Any engine's risk model as a substitute for broker-specific instrument and account validation.
- A large microservice topology merely because a mature product uses one.


---

<!-- Source document: 21-Operator-Runbook.md -->

# 21. Operator Runbook

This runbook is a proposed operational baseline. Exact UI labels and control paths must be aligned with the deployed version. Never infer that a feature exists because it appears here as a requirement.

## 21.1 Initial secure setup

1. Confirm application URL and environment; verify TLS and expected identity provider.
2. Create the operator identity and enable MFA.
3. Verify role/permissions. Do not grant administrative access to unattended agents.
4. Configure alert delivery and security notifications.
5. Add Capital.com credentials using the protected backend workflow; do not paste secrets into chat, issue trackers or source code.
6. Connect to DEMO only for first integration testing.
7. Run protected account discovery and select the intended DEMO account.
8. Verify the selected account from broker-returned metadata.
9. Discover instruments and review instrument precision, margin, trading hours and product rules.
10. Confirm the market feed displays bid/ask and freshness state; verify no synthetic price source.
11. Set conservative, explicit risk parameters and confirm their units and reset timezone.
12. Run SURVEILLANCE, then SIMULATION/PAPER as applicable before any DEMO order testing.

## 21.2 Daily startup

- Confirm current environment and selected broker account.
- Confirm platform version, commit/release identity and current mode.
- Confirm no active incident, global kill or unresolved reconciliation case.
- Start platform and wait through SYNCHRONIZING and VALIDATING.
- Verify account, working orders, deals and positions against broker state.
- Verify history sync gaps and quote freshness.
- Verify instrument metadata and risk policy versions.
- Verify active strategy versions and promotion state.
- Enter MONITORING/MANAGING first; authorize new trading separately.

## 21.3 Before enabling ASSISTED or AUTONOMOUS

- Confirm operator-selected account and environment server-side.
- Confirm mode and permitted broker write path.
- Confirm risk values, daily loss reset, drawdown basis, margin headroom and strategy budgets.
- Confirm strategy artifacts, test evidence and expiry.
- Confirm all instruments are allowed and metadata current.
- Confirm no stale feed, event backlog, UNKNOWN orders or reconciliation mismatch.
- Confirm kill switch reachable and alert delivery functioning.
- For ASSISTED, review and approve each canonical proposal; any plan change invalidates prior approval.
- For AUTONOMOUS, verify account-scoped standing authorization, strategy/version scope, risk limits and expiry.

## 21.4 Managing an active position

Review broker-confirmed quantity, average fill, bid/ask, stop/target protection state, margin and last broker sync. Review ITME thesis and action history. A protection request is not protection until broker acknowledgement and subsequent retrieval confirm it. Avoid manual broker-side changes without reconciling them in Airbase.

## 21.5 Responding to stale market data

- Stop new entries automatically; do not override manually.
- Confirm whether feed is delayed, stale, missing or invalid.
- Check broker session/WebSocket health and instrument subscription state.
- Attempt bounded reconnect and historical backfill.
- Verify sequence/timestamp continuity before marking FRESH.
- Reconcile any orders/positions affected during the gap.
- Resume entries only when readiness and policy gates pass.

## 21.6 Responding to broker disconnect or UNKNOWN order

- Block new entries and related duplicate submissions.
- Do not assume timeout means failure.
- Inspect order state in the broker platform/API through the approved read path.
- Reconnect using the controlled session process.
- Reconcile accounts, working orders, deals and positions.
- Resolve the UNKNOWN case with evidence; never resubmit solely because the UI shows no acknowledgement.
- Escalate if the broker cannot identify the outcome.

## 21.7 Kill switch

A kill switch blocks new entries and/or triggers the configured cancellation/flattening procedure. Confirm the exact switch scope (platform, portfolio, strategy or trade). Record reason and incident. A reset requires authorization, resolved cause, healthy dependencies and reconciliation; it is not an automatic reset after restart.

## 21.8 OFFLINE procedure

1. Inspect open positions, working orders and broker-confirmed protections.
2. Select MANAGE_ONLY when positions should continue receiving active ITME supervision.
3. If using protection handoff, verify every broker-hosted stop/limit individually and record evidence.
4. If FULL_OFFLINE is required, acknowledge that Airbase will cease active management and display remaining broker-side controls/risks.
5. Stop new entries, persist pending commands, handle working-order policy and confirm shutdown state.
6. On restart, synchronize and reconcile before resuming.

## 21.9 Credential rotation

Create replacement secret in secret manager, validate it in DEMO/staging first, deploy controlled secret reference update, restart/re-authenticate adapter, verify account binding, revoke old credential at broker and confirm sessions invalidated. Do not print credentials during any step.

## 21.10 Incident handling

For suspected unauthorized order, unexpected exposure, credential leak, data corruption or broken audit chain:

1. Stop new entries and activate appropriate kill scope.
2. Preserve logs, event IDs, broker references, current state snapshots and chain heads.
3. Reconcile directly against broker truth using protected read access.
4. Follow pre-approved position-risk action; do not improvise an aggressive liquidation without considering market/liquidity constraints.
5. Rotate compromised credentials and revoke authorizations as needed.
6. Open incident record, assign owner and maintain timeline.
7. Do not resume until root cause, evidence integrity and release conditions are reviewed.

## 21.11 Shutdown and end-of-session review

Reconcile all positions/orders and realized P&L. Review unprotected or externally modified positions. Disable new entries. Export mission debriefs and verify Black Box integrity. Run backup/health checks. Select MANAGE_ONLY or FULL_OFFLINE with explicit position treatment.


---

<!-- Source document: 22-Risk-and-Failure-Mode-Register.md -->

# 22. Risk and Failure-Mode Register

Severity is qualitative until measurable operational baselines and owner-approved thresholds are recorded. `Critical` means potential unauthorized exposure, lost control of open positions, or incorrect broker state.

| ID | Failure mode | Severity | Detection | Immediate control / response | Recovery evidence |
|---|---|---|---|---|---|
| F-01 | Wrong account/environment selected | Critical | Broker account/environment mismatch | Block all writes; re-fetch account; isolate secret/session | Verified broker account snapshot and audit event |
| F-02 | LIVE credentials accidentally used in DEMO workflow or vice versa | Critical | Environment tag/secret path mismatch | Environment-bound secret identity; deny startup | Environment test and secret access audit |
| F-03 | Stale/invalid quote | Critical | Freshness/sequence/price validator | Block entry and unsafe amend; alert | Fresh feed + gap recovery evidence |
| F-04 | Instrument precision/contract metadata wrong | Critical | Metadata version/capability validation | Block order and sizing | Broker metadata refresh and conformance test |
| F-05 | Risk reservation race/double allocation | Critical | Constraint conflict / headroom overrun | Atomic DB reservation; deny second request | Concurrency test and ledger reconciliation |
| F-06 | Broker accepts order but response is lost | Critical | Submission timeout and UNKNOWN state | No retry; query/reconcile | Broker order/deal evidence |
| F-07 | Duplicate broker order | Critical | Duplicate IDs/similar order match | Idempotency + reconciliation gate | No duplicate exposure after replay test |
| F-08 | Partial fill not applied locally | High/Critical | Broker/local quantity mismatch | Block new linked exposure; reconcile fill ledger | Fill-by-fill account reconciliation |
| F-09 | Stop change requested but rejected | Critical | Broker rejection or missing protection on re-read | Mark protection not confirmed; fallback policy/alert | Broker-retrieved stop values |
| F-10 | ITME process stops with open position | Critical | Worker heartbeat / last evaluation age | Manage-only HA worker or explicit broker protection handoff | Restart/reconcile and position supervision proof |
| F-11 | Full OFFLINE misunderstood as broker protection | Critical | UI confirms offline while positions open | Mandatory warning and per-position protection status | Operator acknowledgement and broker verification |
| F-12 | AI hallucination or prompt injection | High | Evidence validation/schema/risk policy | Advisory-only; reject unsupported claims | Adversarial evaluation and audit trail |
| F-13 | Strategy sandbox escapes / accesses credentials | Critical | Network/host monitoring, secret audit | Isolated worker, no secrets/egress, terminate worker | Penetration/sandbox isolation test |
| F-14 | DB outage or corrupted state | Critical | DB health/consistency alarms | Block new entries; recover from backup/replay | Restore test and ledger reconciliation |
| F-15 | Event delivery duplicate/out of order | High | Inbox dedupe/sequence checks | Idempotent consumers and replay controls | Deterministic replay test |
| F-16 | Audit chain tampering/deletion | Critical | Hash verification/external checkpoint | Isolate evidence, preserve backups, incident response | Chain verification and restored anchor |
| F-17 | Broker rate limit exceeded | Medium/High | HTTP status, latency and throttle metrics | Central limiter, backoff/jitter, priority queue | Rate-limit conformance evidence |
| F-18 | Session expires mid-trade | High | Session age/auth failure | Block new orders; reconcile after reconnect; keep safe management path | Valid session and broker snapshot |
| F-19 | Time/clock skew | High | NTP/clock offset monitor | Block time-sensitive actions | Clock health and corrected event timing |
| F-20 | Manual/external broker activity | High | Reconciliation detects unknown state | Classify external position/order; block unsafe automation | Resolved external activity case |
| F-21 | Misconfigured risk threshold | Critical | Config schema/invariant review | Require approval, version, change diff and staged activation | Config hash and risk regression tests |
| F-22 | Frontend shows stale state as live | High | Snapshot age/sequence gap | Show freshness; resync; no UI-only authorization | End-to-end UI consistency test |
| F-23 | Dependency supply-chain compromise | Critical | SBOM/vulnerability/signature scan | Pin and quarantine artifact; revoke release | Signed rebuild and scan report |
| F-24 | Backup not restorable | Critical | Restore rehearsal | Block release until restore proven | Successful isolated restore evidence |
| F-25 | Broker/account API semantics change | High/Critical | Contract test failure, release note review | Disable impacted capability; update adapter | New conformance suite and capability snapshot |
| F-26 | Numeric precision/rounding defect | Critical | Property tests, reconciliation mismatch | Decimal arithmetic; round down to valid size | Exact arithmetic test report |

## 22.1 Risk acceptance

No critical risk can be silently accepted for LIVE. Any exception requires an explicit owner-signed ADR/risk acceptance with scope, expiry, compensating controls and rollback plan. An open-ended waiver is not valid.

## 22.2 Operational leading indicators

Monitor counts/age for UNKNOWN orders, unreconciled positions, unconfirmed stops, stale quotes, expired authorizations, pending reservations, event backlog, strategy worker failures and broker reconnect loops. Alert severity escalates as age/headroom approaches the owner-approved threshold.


---

<!-- Source document: 23-Requirements-Traceability-Matrix.md -->

# 23. Requirements Traceability Matrix

This matrix connects the source requirements to consolidated documents and verifiable evidence. It is a verification plan, not evidence that each requirement is already implemented.

| Requirement ID | Source theme | Requirement summary | Document(s) | Verification evidence |
|---|---|---|---|---|
| REQ-001 | Master mandate / product vision | Platform is an autonomous financial operations platform, not a single bot | 01, 02, 03 | Domain/context architecture review |
| REQ-002 | Approved architecture | Seven technical domains govern system design | 02, 03 | Domain ownership and interface review |
| REQ-003 | Full-system plan | Four-hub cockpit | 15 | UX navigation and acceptance walkthrough |
| REQ-004 | Product workshop | Six wings / twenty squadrons as organizational overlay | 03, 19 | Ownership map; no forced service proliferation |
| REQ-005 | Master mandate | Complete lifecycle ITME | 07 | Replay and DEMO position lifecycle tests |
| REQ-006 | Broker integration | Capital.com first broker via adapter | 05 | Adapter contract suite |
| REQ-007 | Product scope | Candidate CFD instrument categories, account-specific discovery | 05, 10 | Instrument capability snapshot per account |
| REQ-008 | Master mandate | Future multi-broker adapters | 05 | Provider port contract conformance |
| REQ-009 | AI integration | Initial ChatGPT and Gemini support | 13 | Provider contract/evaluation tests |
| REQ-010 | AI guardrails | AI cannot bypass deterministic risk or place orders | 08, 13, 14 | Permission/network denial tests |
| REQ-011 | Market data | No synthetic quotes in production/paper | 10, 17 | Source lineage and Paper write-isolation tests |
| REQ-012 | Operating model | Five distinct operating modes | 04, 15 | Server-side mode-write matrix test |
| REQ-013 | Lifecycle addendum | Start/offline/sync/recovery states | 04, 16, 21 | Restart/offline/handoff test |
| REQ-014 | Live authorization addendum | Credentials do not automatically authorize LIVE | 08, 17 | Account-bound authorization test |
| REQ-015 | Risk | Four-level risk authority | 08 | Layered risk rejection tests |
| REQ-016 | Development plan | Atomic capacity reservations | 08 | Concurrent reservation test |
| REQ-017 | Execution reliability | Durable intent, idempotency, UNKNOWN state, no blind retry | 09 | Timeout/fault-injection tests |
| REQ-018 | Broker truth | Broker state authoritative and reconciled | 05, 09, 11 | Snapshot mismatch and recovery tests |
| REQ-019 | Black Box | Tamper-evident trade reconstruction | 11 | Hash-chain verification/replay test |
| REQ-020 | Quant libraries | Reusable versioned indicators and strategies | 06 | Reproducible component/version tests |
| REQ-021 | Quant studio | Isolated user code environment | 06, 14 | Sandbox network/secret/escape tests |
| REQ-022 | Research | Backtest, costs, walk-forward, paper and DEMO gates | 06, 17 | Reproducible research artifacts |
| REQ-023 | Capital protection | Explicit sizing, exposure, drawdown and kill controls | 08 | Risk property tests and kill-switch E2E |
| REQ-024 | Operator UI | Distinct signal/order/fill alerts | 15 | Notification/audio acceptance tests |
| REQ-025 | Observability | Metrics/logs/traces and operational alarms | 16 | Alert simulations and dashboard review |
| REQ-026 | Security | Secret isolation and least privilege | 14 | Secret scan and penetration test |
| REQ-027 | Recovery | Startup reconciliation before enabling entries | 04, 09, 16 | Restart with open position/order test |
| REQ-028 | Release | LIVE gate separate from DEMO validation | 17, 18 | Signed Gate F evidence package |
| REQ-029 | Engineering governance | ADRs and traceability maintained | 00, 19, 23 | PR check and documentation review |
| REQ-030 | Reverse engineering | Study mature projects and adapt patterns with license controls | 20 | Research record and license scan |

## 23.1 Requirement status fields recommended for the issue tracker

Track each requirement with: `requirement_id`, owner, source reference, implementation PR/commit, test IDs, current status (`NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`, `VERIFIED`, `ACCEPTED`, `DEFERRED`), evidence URI/hash, residual risk and release gate. Do not mark VERIFIED from code inspection alone where a runtime/broker test is required.


---

<!-- Source document: 24-Configuration-Management-and-Customization.md -->

# 24. Configuration Management and User Customization

## 24.1 Objective

Users should be able to customize permitted platform, workspace, indicator, strategy and alert settings without weakening mandatory safety controls. Configuration is versioned, validated, auditable and recoverable. “Restore default settings” and “restore original component source” are different operations.

## 24.2 Configuration hierarchy

Recommended resolution order (most specific wins only where the setting is explicitly overrideable):

1. immutable platform safety invariants;
2. environment profile (development, test, DEMO, LIVE);
3. broker/account capability and compliance restrictions;
4. operator-approved platform policy;
5. portfolio/account profile;
6. strategy profile and versioned parameters;
7. mission-specific limits within the parent risk envelope;
8. personal UI/workspace preferences.

No lower-level configuration can override an upper-level restriction. Broker and instrument constraints are not user preferences. A strategy cannot raise its own budget. UI preferences cannot affect server-side authorization.

## 24.3 Configuration categories

| Category | Examples | Editable by | Safety boundary |
|---|---|---|---|
| Platform lifecycle | resource profile, worker enablement, maintenance windows | owner/admin | cannot bypass health/readiness gates |
| Broker connectivity | selected account, stream priorities, reconnect policy | owner/admin | secrets remain in vault; environment is server-bound |
| Trading mode | SURVEILLANCE/SIM/PAPER/ASSISTED/AUTO | authorized operator | server-side transition policy; AUTO/LIVE needs explicit authority |
| Risk policy | loss caps, exposure, max positions, buffers | owner with step-up | versioned approval; no strategy-level override |
| Strategy parameters | indicator periods, threshold, filters, holding constraints | strategy owner/operator | schema bounds; test and artifact versioning |
| Indicator parameters | periods, sources, smoothing | user/strategy owner | parameter validation and warm-up checks |
| Data | symbols, timeframes, retention preferences | user/admin | provider availability and API limits dominate |
| Workspace | chart layout, panels, drawings, watchlists | user | no direct execution permission |
| Notifications | audio category, mute window, channels | user/admin | security and critical risk alarms cannot be suppressed below policy |
| AI | provider preference, model route, token/cost budgets | admin | no permission expansion or model-controlled risk |

## 24.4 Typed configuration contract

Every setting declares stable key, description, data type, default, allowed range/enum, owner, sensitivity, scope, override policy, effective date, version, validation function and migration policy. Secrets are references to a secret vault, not values embedded in configuration JSON.

## 24.5 Versioning and activation

- Every change creates an immutable configuration revision and a diff.
- Validate schema, cross-field constraints, account/instrument compatibility and risk invariants before activation.
- Require approval for safety-critical changes; apply step-up verification for live risk and authorization settings.
- Activation emits an audit event with actor, before/after version, reason and scope.
- Strategy or UI changes can be staged; risk-critical changes require explicit activation and affected mission revalidation.
- Rollback selects a previous approved version; never delete the superseded revision.
- Active positions retain the exact risk/management policy version with which they were opened unless a separately approved migration is applied.

## 24.6 Restore operations

**Restore default parameters:** resets a component's user parameters to the versioned system defaults while preserving its installed source/version. Requires preview and confirmation if a live strategy depends on the component.

**Restore original built-in source:** restores the signed built-in implementation from the registry, creating a new immutable deployment/version. It does not silently overwrite custom code or the artifact managing an active mission.

**Restore configuration profile:** rolls the selected profile back to a prior revision. It must preserve audit history and validate compatibility with the current system version.

## 24.7 Workspace customization

Users can persist 1x1, 2x1 and 2x2 chart layouts, panel sizes, watchlists, timeframes, indicator overlays, drawings and color/accessibility preferences. Workspace export/import uses a schema-versioned JSON document. Import is validated for known symbols, supported indicators, size limits and unsafe URLs. Drawings remain visual annotations unless the user explicitly invokes an order/mission workflow with separate risk validation.

## 24.8 Safe default behavior

Defaults are conservative and explicit. The source documents do not define numeric risk thresholds; therefore this package does not invent them. Before any trading mode that permits writes, the operator must configure and approve numeric limits. Missing required settings block trading. Unknown settings are rejected or ignored only according to a documented backward-compatibility policy; they must never expand permissions.


---

<!-- Source document: 25-Architecture-Diagrams-and-State-Machines.md -->

# 25. Architecture Diagrams and State Machines

This document provides reference diagrams to accompany the component specifications. These are logical contracts; deployment details may vary, but authority boundaries must remain.

## 25.1 Market-to-order sequence

```mermaid
sequenceDiagram
    participant Feed as Capital.com Market Feed
    participant MD as Market Data / Quality
    participant Strat as Strategy Runtime
    participant Gate as Trade Intent Gateway
    participant Risk as Risk Authority
    participant Res as Reservation Ledger
    participant OMS as OMS / EMS
    participant Broker as Capital.com API
    participant Recon as Reconciliation
    participant ITME as ITME

    Feed->>MD: Bid/ask update + timestamp
    MD->>MD: Validate source, precision, freshness, sequence
    MD-->>Strat: Canonical quote/features event
    Strat->>Gate: TradeIntent (versioned, expires)
    Gate->>Gate: Validate schema, mission, mode, strategy, instrument
    Gate->>Risk: Evaluate canonical trade plan
    Risk->>Risk: Platform → Portfolio → Strategy → Trade checks
    Risk-->>Res: Approved plan + risk budget
    Res->>Res: Atomic reserve against plan hash
    Res-->>OMS: Reservation ID + expiry
    OMS->>OMS: Persist intent/idempotency/outbox
    OMS->>Broker: Authorized broker order request
    Broker-->>OMS: Acknowledgement / rejection / timeout
    OMS->>Recon: Verify order/deal state
    Recon->>Broker: Read broker account/orders/deals/positions
    Broker-->>Recon: Broker-confirmed state
    Recon-->>OMS: Reconciled order/position state
    OMS-->>ITME: Confirmed open position + fill details
    ITME->>Risk: Protective/management action request
    Risk-->>OMS: Validated action and permission
```

## 25.2 Unknown-order recovery

```mermaid
sequenceDiagram
    participant OMS
    participant Broker
    participant Recon
    participant Risk
    OMS->>OMS: Persist SUBMISSION_PENDING
    OMS->>Broker: Submit order
    Note over Broker,OMS: Connection times out; acceptance is uncertain
    OMS->>OMS: Mark UNKNOWN; hold idempotency and reservation
    OMS-->>Risk: Block duplicate / related new exposure
    Recon->>Broker: Query order, deals, positions and account state
    alt Broker confirms accepted/fill
        Broker-->>Recon: Order/deal reference and state
        Recon-->>OMS: Resolve to ACKNOWLEDGED/PARTIAL/FILLED
        OMS->>Risk: Commit actual exposure; release remainder
    else Broker confirms not accepted
        Broker-->>Recon: No matching broker order/deal, within reliable lookup scope
        Recon-->>OMS: Resolve rejection/not-submitted with evidence
        OMS->>Risk: Release reservation
    else Broker state remains ambiguous
        Broker-->>Recon: Incomplete or inconsistent response
        Recon-->>OMS: Keep UNKNOWN / RECONCILIATION_REQUIRED
        OMS->>Risk: Continue blocking
    end
```

## 25.3 ITME position management loop

```mermaid
flowchart TD
    A[Broker-confirmed position snapshot] --> B{Quote and state fresh?}
    B -- No --> C[Block new exposure and unsafe adjustment]
    C --> D[Reconnect / reconcile / alert]
    B -- Yes --> E[Re-evaluate thesis, regime, P&L and portfolio risk]
    E --> F{Hard risk or invalidation trigger?}
    F -- Yes --> G[Risk-authorized reduce or exit]
    F -- No --> H{Protection should tighten?}
    H -- Yes --> I[Build canonical stop/partial plan]
    H -- No --> J[HOLD / monitor on bounded cadence]
    I --> K[Validate broker constraints + risk]
    K --> L[Submit through OMS]
    L --> M[Broker confirmation and re-read]
    M --> N{Protection/position confirmed?}
    N -- Yes --> O[Update position + Black Box]
    N -- No --> P[UNKNOWN / unprotected incident / fallback]
    G --> M
    J --> E
    O --> E
```

## 25.4 Mode and environment separation

```mermaid
flowchart LR
    subgraph Mode[Trading Operating Mode]
      S[SURVEILLANCE]
      SIM[SIMULATION]
      P[PAPER_OPERATIONS]
      A[ASSISTED]
      AU[AUTONOMOUS]
    end
    subgraph Account[Broker Account Environment]
      D[DEMO]
      L[LIVE]
      N[Not Connected]
    end
    subgraph Auth[Execution Authorization]
      X[No Write Authority]
      E[Per-Trade Clearance]
      T[Scoped Standing Authority]
    end
    S --> X
    SIM --> X
    P --> X
    A --> E
    AU --> T
    D -. selected account .- E
    D -. selected account .- T
    L -. selected account .- E
    L -. selected account .- T
    N -. any mode requiring broker .- X
```

The diagram is conceptual: `ASSISTED`/`AUTONOMOUS` also require server-side account/environment resolution, authorization, risk and reservation. SIM/PAPER must not be given broker write capabilities even if a LIVE account is configured elsewhere.

## 25.5 Platform lifecycle state diagram

```mermaid
stateDiagram-v2
  [*] --> OFFLINE
  OFFLINE --> STARTING: START
  STARTING --> SYNCHRONIZING: dependencies loaded
  SYNCHRONIZING --> VALIDATING: account/history/state fetched
  VALIDATING --> READY: all readiness checks pass
  READY --> MONITORING: read/observe enabled
  MONITORING --> MANAGING: position supervision enabled
  MANAGING --> TRADING: entries separately authorized
  TRADING --> MANAGING: new entries disabled
  MONITORING --> STOPPING: OFFLINE request
  MANAGING --> STOPPING: approved handoff / no active positions
  TRADING --> STOPPING: stop entries and apply shutdown policy
  STARTING --> DEGRADED: dependency failure
  SYNCHRONIZING --> DEGRADED: unreconciled state
  VALIDATING --> DEGRADED: gate failure
  MONITORING --> DEGRADED: critical dependency lost
  MANAGING --> DEGRADED: management degraded
  TRADING --> DEGRADED: execution safety failure
  DEGRADED --> RECOVERING: recovery initiated
  RECOVERING --> SYNCHRONIZING: state reload
  STOPPING --> OFFLINE: shutdown barrier passed
```

## 25.6 Deployment topology (initial target)

```mermaid
flowchart TB
  UI[Web Workstation] --> EDGE[HTTPS API Gateway]
  EDGE --> API[Application API]
  API --> PG[(PostgreSQL)]
  API --> AUTH[Identity Provider / OIDC]
  API --> VAULT[Secret Manager]
  API --> BUS[Outbox / Event Dispatcher]
  BUS --> MD[Market Data Worker]
  BUS --> TR[Trading + OMS/ITME Worker]
  BUS --> ANA[Analytics / Research Workers]
  MD --> CAP[Capital.com Read Adapter]
  TR --> CAPW[Capital.com Execution Adapter]
  STRAT[Isolated Strategy Workers] --> API
  API --> OBJ[(Object Storage / Artifacts)]
  OBS[Metrics / Logs / Traces / Alerts] --- API
  OBS --- MD
  OBS --- TR
```

Production deployment must additionally enforce network segmentation, separate DEMO/LIVE secret identities and a hard denial of broker-write routes from PAPER/SIM workloads.


---

<!-- Source document: 26-Database-Schema-and-Event-Contracts.md -->

# 26. Database Schema and Event Contracts

## 26.1 Relational schema baseline

The following is a logical table catalogue for PostgreSQL. Exact column types, constraints and normalization should be finalized in migrations after repository review. Primary keys are UUID/opaque IDs unless a provider reference requires a separate indexed value.

| Table | Key fields / purpose |
|---|---|
| `operators` | operator ID, identity subject, status, created/updated |
| `roles`, `operator_roles` | role definitions and scope bindings |
| `service_principals` | workload identity, capabilities, status |
| `broker_providers` | provider code, adapter version, capability schema |
| `broker_accounts` | local account ref, provider, environment, masked identity, currency, selected state |
| `broker_account_capabilities` | account ref, capability snapshot/version/hash, verified timestamp |
| `secret_references` | provider/account, vault reference, rotation metadata; never secret plaintext |
| `instruments` | canonical ID, category, normalized identity |
| `instrument_provider_mappings` | canonical ID, provider epic, product type, effective metadata version |
| `instrument_metadata_versions` | precision, contract size/value, size step, margin, hours, stop rules, funding, source hash |
| `market_quotes` | quote ID, instrument, provider timestamp, received timestamp, bid/ask, quality, payload hash |
| `market_bars` | instrument, timeframe, bar interval, OHLC, volume/tick data, source/revision |
| `market_sync_checkpoints` | provider, instrument, timeframe, last complete interval, gap status |
| `indicator_definitions`, `indicator_versions` | stable ID, version, source hash, metadata, license, built-in/custom flag |
| `indicator_parameters` | version, schema, defaults and allowed bounds |
| `strategy_definitions`, `strategy_versions` | strategy identity, version, source hash, artifact, dependencies, state schema |
| `strategy_instances` | version, mission, runtime state, health and worker reference |
| `strategy_test_runs` | data snapshot, config, execution model, metrics, evidence hash |
| `missions` | account, strategy/version, objective, risk policy, state, expiry |
| `trade_intents` | proposal schema, source refs, status, expiry, idempotency key |
| `risk_policies`, `risk_policy_versions` | thresholds, units, scopes, approvals, effective date |
| `risk_decisions` | plan hash, verdict, reason codes, input snapshot, policy version |
| `risk_reservations` | reservation ID, plan hash, amount, expiry, state, commit/release facts |
| `orders` | local order ID, account, plan hash, state, requested/filled/remainder sizes, broker refs |
| `order_events` | immutable normalized/raw provider transition references |
| `executions` | fill/deal ID, order ID, quantity, price, costs, timestamp, broker payload hash |
| `positions` | local projection, broker position ref, quantity, average price, state/version |
| `position_snapshots` | broker/derived snapshot, mark quote ref, P&L/margin, quality |
| `itme_decisions` | decision inputs/policy/action/reason, position version and source refs |
| `protection_commands` | stop/target/partial action, state, broker acknowledgement and confirmation |
| `reconciliation_runs`, `reconciliation_cases` | source snapshots, diffs, incident status and resolution event |
| `operating_mode_transitions` | from/to, actor, timestamp, policy and reason |
| `platform_lifecycle_events` | lifecycle transition, readiness evidence and worker state |
| `live_authorizations` | account, operator, environment, scopes, expiry/revocation, policy hash |
| `outbox_events`, `inbox_events` | durable dispatch and consumer deduplication |
| `blackbox_events`, `blackbox_chain_heads` | event envelope, sequence, prev/current hash, anchor refs |
| `configuration_profiles`, `configuration_versions` | scoped settings, schema and immutable version/diff |
| `workspaces`, `workspace_versions` | layout JSON, drawings, schema/version and owner |
| `notifications`, `notification_preferences` | event reference, severity, delivery, acknowledgement, audio preferences |

## 26.2 Critical constraints and indexes

- Unique `(provider, environment, broker_account_identifier)` for verified account bindings.
- Unique `(provider, provider_epic, effective_version)` for instrument mappings.
- Unique idempotency key and client order reference per account/environment scope.
- Unique `(consumer_name, event_id)` for inbox deduplication.
- Unique `(chain_id, sequence_number)` and immutable chain hash fields for Black Box events.
- Index orders by `(account_id, status, updated_at)`; positions by `(account_id, state)`; reservations by `(account_id, state, expires_at)`; events by `(aggregate_id, sequence)` and `(correlation_id)`.
- Foreign keys enforce mission/strategy/account linkage. Use soft archival or immutable events, not destructive cascade deletion for financial records.
- Use database transactions/constraints for reservations, idempotency and outbox atomicity.

## 26.3 Event envelope

```json
{
  "event_id": "uuid",
  "event_type": "OrderSubmissionRequested",
  "schema_version": 1,
  "occurred_at": "ISO-8601 UTC",
  "recorded_at": "ISO-8601 UTC",
  "producer": "oms-service",
  "aggregate_type": "Order",
  "aggregate_id": "uuid",
  "aggregate_version": 7,
  "correlation_id": "uuid",
  "causation_id": "uuid",
  "account_ref": "opaque-account-reference",
  "environment": "DEMO",
  "payload": {},
  "payload_hash": "sha256"
}
```

## 26.4 Core event catalogue

- `MarketQuoteReceived`, `MarketDataQualityChanged`, `MarketHistorySyncCompleted`.
- `RegimeAssessmentCreated`, `OpportunityDetected`, `TradeIntentSubmitted`, `TradeIntentRejected`.
- `RiskAssessmentApproved`, `RiskAssessmentRejected`, `RiskCapacityReserved`, `RiskReservationCommitted`, `RiskReservationReleased`.
- `OrderIntentPersisted`, `OrderSubmissionRequested`, `BrokerOrderAcknowledged`, `BrokerOrderRejected`, `OrderSubmissionUnknown`, `OrderPartiallyFilled`, `OrderFilled`, `OrderCancelRequested`, `OrderCancelled`.
- `BrokerPositionObserved`, `PositionReconciled`, `ReconciliationDiscrepancyDetected`, `ReconciliationResolved`.
- `ITMEDecisionRecorded`, `ProtectionAmendmentRequested`, `ProtectionBrokerConfirmed`, `PositionReductionRequested`, `PositionClosed`.
- `TradingModeChanged`, `PlatformLifecycleChanged`, `LiveAuthorizationGranted`, `LiveAuthorizationRevoked`, `KillSwitchTripped`, `KillSwitchReset`.
- `BlackBoxCorrectionAppended`, `MissionDebriefCompleted`.

Events are immutable facts or accepted commands. Commands and events must be differentiated. A request is not a broker-confirmed fact.

## 26.5 Migrations and schema evolution

Every schema change is versioned and tested forward/backward against supported deployments. Use additive migrations where possible; destructive changes require a staged migration plan, backup/restore plan and compatibility window. Event schemas are versioned; consumers must reject unsupported versions safely or use explicit upcasters. Never silently reinterpret old financial data with new units.

## 26.6 Data retention and privacy

Define retention by data category, legal requirement and product need. Market ticks may have different retention from financial audit events. Personal/account data is minimized and masked in analytics. Secrets and session tokens are never stored in event payloads. Audit deletion, legal hold and export require owner/admin governance and jurisdictional review.


---

<!-- Source document: 27-C4-Architecture-Views.md -->

# 27. C4 Architecture Views

**Scope:** logical C4 views for Airbase Trader Pro. These views describe responsibilities and trust boundaries, not fixed deployment counts. The system may begin as a modular monolith with isolated workers while retaining the logical components shown.

## 27.1 Level 1 — System Context

```mermaid
flowchart TB
  Owner[Person: Platform Owner / Operator]
  Support[Person: Engineering / Operations Support]
  ATP[Software System: Airbase Trader Pro]
  Capital[External System: Capital.com API\nDEMO / LIVE accounts, prices, orders, positions]
  OpenAI[External System: OpenAI ChatGPT API]
  Gemini[External System: Google Gemini API]
  Identity[External System: Identity Provider\nOIDC / Firebase Auth adapter]
  Storage[External System: Managed Database / Secret Vault / Object Storage]

  Owner -->|Commands, configuration, approval, monitoring| ATP
  Support -->|Deployment, diagnostics, incident response| ATP
  ATP -->|Authenticated account, market data, order and reconciliation APIs| Capital
  ATP -->|Bounded advisory requests; no execution authority| OpenAI
  ATP -->|Bounded advisory requests; no execution authority| Gemini
  ATP <-->|Identity tokens and role claims| Identity
  ATP <-->|Transactional state, artifacts, secrets by reference| Storage
```

### System responsibilities

Airbase Trader Pro coordinates quantitative research, market intelligence, strategy orchestration, deterministic risk, execution, active position management and operational learning. Capital.com remains authoritative for broker account, order, deal and position state. AI providers return advisory model output; they are not trusted execution authorities. The operator retains authorization and policy control.

## 27.2 Level 2 — Container View

```mermaid
flowchart TB
  Operator[Operator Browser]
  subgraph ATP[Airbase Trader Pro]
    Web[Web Workstation\nReact / TypeScript]
    Gateway[API Edge / Identity / RBAC]
    Command[Command & Control Module]
    Intelligence[Intelligence & Market Data Module]
    Fleet[Fleet / Strategy Governance Module]
    Strategy[Isolated Strategy Workers]
    Risk[Defense & Risk Module]
    Execution[OMS / EMS / ITME Runtime]
    Adapter[Capital.com Adapter]
    AI[AI Model Gateway]
    Research[Research / Backtest Workers]
    Events[Event Bus + Outbox / Inbox]
    DB[(PostgreSQL System of Record)]
    TS[(Time-Series / Market History Store)]
    Vault[Secret Manager]
    Object[(Object Storage / Artifacts / Backups)]
    Obs[Telemetry / Logs / Traces / Alerts]
  end
  Broker[Capital.com API]
  Model1[OpenAI API]
  Model2[Gemini API]
  IdP[Identity Provider]

  Operator --> Web --> Gateway
  Gateway <--> IdP
  Gateway --> Command
  Gateway --> Intelligence
  Gateway --> Fleet
  Gateway --> Risk
  Command <--> Events
  Intelligence <--> Events
  Fleet <--> Events
  Strategy <--> Events
  Risk <--> Events
  Execution <--> Events
  Research <--> Events
  Events <--> DB
  Intelligence <--> TS
  Research <--> TS
  Fleet --> Strategy  Strategy --> Risk
  Risk --> Execution
  Execution --> Adapter --> Broker
  Adapter --> Vault
  AI --> Model1
  AI --> Model2
  Intelligence --> AI
  Research --> AI
  Fleet --> Object
  Research --> Object
  DB --> Object
  Obs --- Gateway
  Obs --- Strategy
  Obs --- Execution
  Obs --- Adapter
```

### Container trust boundaries

- Strategy workers are isolated and do not receive broker secrets or direct database-write credentials.
- AI gateway has no broker execution credentials and no risk/authorization mutation interface.
- Broker write credential is scoped to the execution adapter and environment.
- Workstation access is mediated by the API gateway; WebSocket/SSE channels are read-only projections.
- `PAPER_OPERATIONS` and `SIMULATION` run through an adapter/ledger configuration with no broker write capability.

## 27.3 Level 3 — Component View: Trade-to-Execution Path

```mermaid
flowchart TB
  Intent[Trade Intent Gateway]
  Schema[Intent Schema / Freshness Validator]
  Auth[Mode / Account / Mission Authorization]
  Risk[Deterministic Risk Coordinator]
  R1[Platform Risk Check]
  R2[Portfolio Risk Check]
  R3[Strategy Risk Check]
  R4[Trade / Order Risk Check]
  Size[Position Sizing Calculator]
  Reservation[Atomic Capacity Reservation]
  Hash[Canonical Plan Hash]
  OMS[Order Management Service]
  Repo[Order Repository + Outbox]
  Idem[Idempotency / Duplicate Guard]
  EMS[Execution Management Service]
  Adapter[Broker Adapter Port]
  Reconcile[Broker Reconciliation Service]
  Audit[Black Box / Append-only Audit]

  Intent --> Schema --> Auth --> Risk
  Risk --> R1 --> R2 --> R3 --> R4
  R4 --> Size --> Hash --> Reservation
  Reservation --> OMS
  OMS --> Idem --> Repo
  Repo --> EMS --> Adapter
  Adapter --> Reconcile
  Reconcile --> OMS
  Intent --> Audit
  Risk --> Audit
  Reservation --> Audit
  OMS --> Audit
  Reconcile --> Audit
```

### Component responsibilities

- **Trade Intent Gateway:** validates strategy proposal and expiry; cannot authorize a trade.
- **Authorization validator:** resolves mode/environment/account and checks mission/strategy scopes server-side.
- **Risk coordinator:** executes the four-layer risk chain and returns typed reasons.
- **Sizing calculator:** uses broker-confirmed contract and account metadata with decimal arithmetic.
- **Canonical hash:** ensures the approval/reservation is bound to immutable proposed terms.
- **Reservation service:** atomically reserves portfolio capacity before order submission.
- **OMS:** persists durable order intent, enforces idempotency and owns normalized state machine.
- **EMS/adapter:** sends provider-specific requests only with approved reservation and authority context.
- **Reconciliation:** resolves actual broker state and handles uncertain acknowledgement.
- **Black Box:** records the decision chain and state transitions.

## 27.4 Level 3 — Component View: ITME

```mermaid
flowchart TB
  Events[Quote / Fill / Timer / Risk Events]
  Snapshot[Position Snapshot Loader]
  Quality[Freshness and Consistency Gate]
  Thesis[Thesis Validity Evaluator]
  Features[Market / Regime / Volatility / Liquidity Features]
  PnL[P&L / Excursion / R-Multiple Calculator]
  Health[Position Health Assessment]
  Policy[Versioned ITME Policy Engine]
  Proposal[Management Action Proposal]
  Risk[Risk and Broker Constraint Validator]
  OMS[OMS / EMS]
  Confirm[Broker Confirmation and Re-read]
  Record[ITME Decision + Black Box]

  Events --> Snapshot --> Quality
  Quality -->|valid| Thesis
  Quality -->|invalid| Record
  Thesis --> Features
  Thesis --> PnL
  Features --> Health
  PnL --> Health
  Health --> Policy --> Proposal --> Risk
  Risk --> OMS --> Confirm --> Snapshot
  Quality --> Record
  Thesis --> Record
  Health --> Record
  Policy --> Record
  Risk --> Record
  Confirm --> Record
```

## 27.5 C4 and source-level alignment

| C4 level | Governing source concept | Consolidated reference |
|---|---|---|
| Level 1 — Context | Autonomous financial operations platform and external actors/providers | Docs 01, 02, 05, 13 |
| Level 2 — Containers | Seven domains, control/intelligence/execution planes, data and infrastructure | Docs 02, 03, 16 |
| Level 3 — Components | OMS/EMS, risk authority, ITME, market data, AI gateway | Docs 05–14, 26 |
| Dynamic view | Trade submission, unknown order recovery and position management | Docs 07, 09, 25 |

## 27.6 Diagram governance

Any code-level change that alters authority boundaries, service ownership, event paths, persistence or network access must update the corresponding C4 view and ADR in the same pull request. A diagram is not evidence that the component exists in code; implementation status must be proven through repository inspection and tests.
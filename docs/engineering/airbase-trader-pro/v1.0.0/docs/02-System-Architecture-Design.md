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
- **Time-series storage:** market ticks/bars and computed features; select Timescale/Postgres partitioning or a dedicated store after workload tests.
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

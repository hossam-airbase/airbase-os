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
  Fleet --> Strategy
  Strategy --> Risk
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

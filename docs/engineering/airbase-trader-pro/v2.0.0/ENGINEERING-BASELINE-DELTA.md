# Airbase Trader Pro — Engineering Baseline Delta v2.0.0

**Document ID:** ATP-ENG-BASELINE-2.0.0  
**Status:** Engineering baseline proposal; pending owner review and CI validation  
**Baseline date:** 2026-12-24  
**Repository baseline:** `hossam-airbase/airbase-os`  
**Base branch commit:** `84bec581213b321bf6486d7fe0188299dd329fab`  
**Supersedes:** Nothing. The approved `v1.0.0` package remains immutable and governing.

> This addendum records the current repository state, resolves implementation-level ambiguities, and establishes the next engineering baseline. It is not a declaration of production readiness, broker conformance, regulatory approval, or permission to trade real capital.

## 1. Safety assumptions and failure modes

### 1.1 Non-negotiable operating boundary

Until a separately approved LIVE release gate is completed:

```dotenv
CAP_ENV=demo
CAP_ALLOW_TRADING=false
```

No LIVE credentials, account activation, order submission, autonomous entry, or real-capital management may be enabled by this baseline. A UI mode, environment variable, successful build, or DEMO account selection is not sufficient authorization.

### 1.2 Failure modes that shape the architecture

| Failure | Required system response |
|---|---|
| Broker request times out after transmission | Persist outcome as UNKNOWN; do not resubmit; reconcile broker truth first |
| Broker stream disconnects or quote becomes stale | Block new entries and price-sensitive changes; retain last confirmed protection state; alert |
| Broker account identity differs from selected account | Reject operation; quarantine session; audit mismatch |
| Partial fill or duplicate fill event | Deduplicate by broker fill identity; update ledger transactionally |
| DB/outbox unavailable | Fail closed for new entries; do not claim a command was accepted |
| Risk snapshot missing, stale or mixed-time | Reject new risk; do not release reservations |
| ITME or AI service fails | AI-independent deterministic risk and broker reconciliation remain operational; mark supervision degraded |
| Stop amendment rejected or unknown | Never label protection as active until broker read-back confirms it |
| Strategy process crashes | Isolate strategy; reconcile orders/positions; preserve position management |
| Concurrent strategies reserve exposure | Serialize/atomically reserve account risk in the transactional store |
| Process restart / single-instance host sleeps | Re-authenticate and reconcile before any write permission is restored |

**Design consequence:** at-least-once event delivery, idempotent consumers, durable state transitions, broker read-back, and fail-closed entry authorization are mandatory. Global exactly-once delivery is not claimed.

## 2. Repository facts and implementation boundary

The active `main` head at baseline capture is `84bec581213b321bf6486d7fe0188299dd329fab` (v2.0.0 web upgrade). The commit's Actions check inventory showed one completed successful `test` check. This is not a complete release-gate suite.

The repository currently contains:
- `src/airbase/`: Python persistence, risk-gated intent acceptance, outbox dispatch, broker-truth reconciliation, position ledger and safety controls.
- `src/airbase-v2/`: TypeScript domain types, Capital adapter/vault, OMS state machine, risk sizing, quantitative indicators/strategies/regime, APME and server helpers.
- `apps/web/`: Next.js application workspace.
- `migrations/`: database migrations.
- `docs/engineering/airbase-trader-pro/v1.0.0/`: approved immutable specification package.
- `docs/design/`: approved V2 workspace and design contract.

The repository README reports TDP-001 through TDP-007A integrated, but that declaration is not equivalent to independent end-to-end acceptance. The README also states that the Capital.com account-selection UI has not completed a real broker acceptance run or hosted deployment, and that the hosted DEMO slice is single-instance/process-local.

### 2.1 Authority decision for the transition

The codebase currently contains overlapping TypeScript and Python OMS/risk/broker/position concepts. Two independent financial authorities would create split-brain order state and inconsistent risk decisions.

**Interim rule:** the existing Python durable OMS, risk gate, reservation store, transactional outbox, fill/position ledger and broker-truth reconciliation are the canonical financial-state path. TypeScript v2 modules may serve the UI/application, deterministic analytical and advisory roles, but must not independently dispatch broker writes or settle financial state. A future migration to a Rust or TypeScript execution core requires a dedicated ADR, parity tests, migration plan and a single-writer cutover. This interim rule does not assert that every current route already conforms; route-by-route enforcement is a mandatory audit task.

### 2.2 PR #14 disposition

PR #14 (`work/trader-pro-workspace-ui`) is still open and Draft, based on the older `398a2cf...` main commit rather than current `84bec581...`. Its checks passed on its own earlier head, but that does not validate it against current main. Do not merge it as-is. Rebase/update it onto current main, rerun all CI, inspect the full diff and rendered accessibility states, then decide whether to merge or close. Keep the branch and PR available until that review is complete.

## 3. Architecture baseline

Preserve the seven approved domains. Implement them first as a modular monolith with isolated worker processes and explicit domain ports. Extract services only when measured scaling, fault isolation, security or ownership needs justify distributed-systems complexity.

### 3.1 Logical planes

1. **Control plane:** identity, policy, operator approvals, missions, strategy lifecycle, configuration and fleet orchestration.
2. **Intelligence plane:** broker market data, validation, feature computation, regimes, opportunities, research and AI advisory.
3. **Execution plane:** risk authorization, atomic reservation, OMS/EMS, broker adapter, fills, positions, ITME protective actions and reconciliation.
4. **Evidence plane (cross-cutting):** immutable business events, audit records, decision snapshots, telemetry and replay.

### 3.2 C4 — system context

```mermaid
flowchart LR
  Operator[Operator / Administrator] --> Workstation[Airbase Workstation]
  Workstation --> API[Authenticated API Edge]
  API --> Command[Command & Control]
  Command --> Fleet[Strategy Fleet]
  Market[Capital.com Market Data] --> Intelligence[Intelligence & Surveillance]
  Intelligence --> Fleet
  Fleet --> Intent[Trade Intent Gateway]
  Intent --> Risk[Deterministic Risk Authority]
  Risk --> Reservation[Atomic Risk Reservation]
  Reservation --> OMS[Canonical OMS / EMS]
  OMS --> Adapter[Capital.com Adapter]
  Adapter --> Broker[Capital.com DEMO API]
  Broker --> Reconcile[Broker Truth Reconciliation]
  Reconcile --> Ledger[Canonical Fill / Position Ledger]
  Ledger --> ITME[Intelligent Trade Management]
  ITME --> Risk
  All[All domain transitions] --> Evidence[Append-only Black Box / Audit]
  Evidence --> Analytics[Mission Analysis & Learning]
  AI[AI Advisory Gateway] -. constrained advice .-> Intelligence
  AI -. explanations .-> Analytics
```

### 3.3 Domain/service responsibility matrix

| Domain | Authoritative responsibilities | Must not own |
|---|---|---|
| I Command & Control | Policy, user intent, missions, strategy authorization, capital allocation policy | Broker transport or direct fills |
| II Intelligence | Market data quality, features, regime, opportunity evidence | Order submission or capital authorization |
| III Fleet & Strategy | Strategy registry/runtime, versioned intents, lifecycle | Broker credentials, portfolio risk override |
| IV Execution | OMS/EMS, broker adapter, order state, fill ingestion, reconciliation | Strategy signal generation |
| V Defense & Risk | Deterministic limits, sizing, atomic reservation, kill switch, portfolio constraints | AI-defined limit mutation |
| VI Base Operations | Secrets, identity, event transport, telemetry, deployment, recovery | Trading decisions |
| VII Mission Analysis | Replay, attribution, backtesting, model evaluation, debrief | Live broker write authority |

### 3.4 Component and deployment shape

Initial deployment:
- Next.js web application.
- Authenticated API/application service.
- Python financial core and outbox/reconciliation workers.
- PostgreSQL as transactional source of truth.
- Broker REST/WebSocket adapter process, isolated from user strategy code.
- Secret manager/KMS-backed credential vault.
- Object storage for immutable archives and strategy artifacts.
- OpenTelemetry-compatible metrics, logs and traces.

Keep Redis optional for cache/rate-limit/read models only. Do not place authoritative balances, fills, positions, order status, risk reservations or kill-switch state solely in Redis. Kafka is not a V1 prerequisite: start with transactional outbox/inbox and a typed internal bus; benchmark NATS JetStream/Kafka only when independent consumers or throughput require it.

## 4. Initial architecture decisions (ADR register)

| ADR | Decision | Status | Rationale / trade-off |
|---|---|---|---|
| ADR-001 | Preserve seven-domain architecture; modular monolith first | Accepted baseline | Lower operational complexity; retain extraction seams |
| ADR-002 | Python durable OMS/risk/ledger is interim financial authority | Accepted interim | Avoid dual writers; requires strict TypeScript route audit |
| ADR-003 | AI is advisory, never broker-authoritative | Accepted | Deterministic, independently enforceable controls |
| ADR-004 | PostgreSQL + transactional outbox/inbox for critical state | Accepted | Atomic business state/event persistence; at-least-once delivery |
| ADR-005 | Broker truth outranks local projections | Accepted | Prevent phantom fills/positions and unsafe retries |
| ADR-006 | No Redis-only financial state; no Kafka until justified | Accepted | Simplicity and durability before throughput optimization |
| ADR-007 | DEMO-only until independent LIVE gates | Accepted | Prevent unvalidated software reaching capital |
| ADR-008 | Reuse mature engine patterns; no wholesale engine import | Accepted | Preserve broker-specific semantics and avoid competing runtime |

ADRs requiring implementation-specific closure: Capital.com instrument metadata and order capability conformance; single-instance session vault replacement; chart data-source policy; production identity provider; broker snapshot completeness; TypeScript/Python authority cutover (if ever).

## 5. Technology baseline and trade-offs

| Concern | Baseline | Decision rule |
|---|---|---|
| Web | Existing Next.js + TypeScript | Retain current application; no framework rewrite |
| Durable domain core | Existing Python 3.11+ | Continue while measured performance and correctness are adequate |
| Financial arithmetic | Python `Decimal`; integer/decimal tick units in TypeScript | No binary float for money, quantity, price increments or P&L settlement |
| Database | PostgreSQL | Transactional authority; schema migrations mandatory |
| ORM/migrations | Existing SQLAlchemy/Alembic and Drizzle where currently used | One owner/migration path per schema/table; avoid dual schema ownership |
| Market/analytics | Postgres partitioning initially; ClickHouse/Timescale only after benchmark | Choose from measured ingest/query profile |
| Eventing | Transactional outbox/inbox + typed envelopes | Add broker only when throughput/fanout requires it |
| Low-level runtime | Rust candidate | Only after profiling identifies a hot-path bottleneck |
| Charting | Existing Lightweight Charts dependency | Must display bid/ask provenance, timestamps, gaps and stale state |
| Observability | OpenTelemetry-compatible | Trace IDs across intent → risk → OMS → broker → reconciliation |

Do not introduce microservices, Rust, Kafka, Redis or ClickHouse simply for prestige. Each adds deployment, security, operational and failure-mode costs.

## 6. Master data architecture

### 6.1 Core aggregates and ownership

| Aggregate | Primary key | Essential fields / invariants |
|---|---|---|
| BrokerAccountBinding | account_binding_id | user_id, broker, environment, broker_account_id, verified_at, status; account scope immutable per command |
| Instrument | instrument_id | broker_epic, asset_class, currency, precision, min_size, max_size, size_increment, contract_multiplier, market_hours, metadata_version |
| Strategy | strategy_id | strategy_version, artifact_hash, parameters_hash, status, risk_policy_id |
| Mission | mission_id | strategy_id/version, account_binding_id, operating_mode, authorization, lifecycle |
| TradeIntent | intent_id | account, instrument, direction, entry thesis, stop, target, expiry, strategy version, idempotency key |
| RiskReservation | reservation_id | account, policy_version, amount, currency, intent/order, expiry, state; atomic capacity accounting |
| Order | order_id | client_order_id, broker_order_id, account, instrument, side, type, qty, limit/stop, status, version |
| Fill | fill_id | broker_fill_id unique per broker/account, order_id, qty, price, timestamp, fees, currency, correction reference |
| Position | position_id | broker_deal_id, account, instrument, direction, quantity, average entry, stop/target, broker version |
| PositionAction | action_id | position_id, action type, preconditions, policy version, decision evidence, broker confirmation |
| MarketObservation | observation_id | instrument, bid, ask, source timestamp, receive timestamp, sequence, quality flags |
| DecisionRecord | decision_id | subject, decision kind, model/strategy/policy versions, input hash, evidence refs, output, reason |
| AuditEvent | event_id | actor, action, target, timestamp, correlation/causation IDs, before/after hashes |

All monetary values must carry currency and scale. Store raw broker payloads only after secret/PII redaction and with schema/version provenance. Use UTC timestamps plus source and receive times.

### 6.2 PostgreSQL transaction invariants

- Order intent, reservation, lifecycle event and outbox record commit atomically.
- A broker fill is inserted idempotently using a unique broker-scoped fill identity.
- Corrections append reversal/correction records; never rewrite the original fill.
- Position projection updates and ledger postings commit in one transaction.
- Reservation release requires terminal broker truth and complete reconciliation evidence.
- Account/environment scoping is part of every financial uniqueness constraint and query.
- Optimistic aggregate versioning prevents lost updates; account-level reservation uses row/advisory locking or serializable transaction with retry on serialization failure.
- Every state transition records actor, policy version, reason and correlation ID.

## 7. Event-driven contracts

### 7.1 Envelope

```json
{
  "event_id": "uuid",
  "event_type": "OrderSubmissionRequested",
  "schema_version": 1,
  "occurred_at": "2026-12-24T00:00:00Z",
  "producer": "oms",
  "aggregate_type": "Order",
  "aggregate_id": "uuid",
  "aggregate_version": 7,
  "account_ref": "opaque-account-reference",
  "correlation_id": "uuid",
  "causation_id": "uuid",
  "payload": {}
}
```

Do not put broker secrets, API keys, raw auth tokens or unnecessary personal information in events.

### 7.2 Initial event catalogue

| Event | Producer | Consumers | Required semantics |
|---|---|---|---|
| MarketQuoteObserved | Market Data | Feature engine, ITME, UI | Sequence/freshness validation |
| MarketDataStale | Market Data | Risk, ITME, alerting | Fail closed for new entries |
| OpportunityDetected | Intelligence | Strategy fleet, analytics | Evidence and feature versions |
| TradeIntentProposed | Strategy | Risk | Idempotent intent |
| RiskDecisionRecorded | Risk | OMS, audit, UI | Policy/snapshot version |
| RiskCapacityReserved | Risk | OMS, audit | Atomic reservation |
| OrderSubmissionRequested | OMS | Broker adapter | One-shot external mutation |
| BrokerOrderAcknowledged | Adapter | OMS, audit | Broker reference and raw redacted response |
| BrokerOutcomeUnknown | Adapter | Reconciliation, risk, alerts | Never auto-retry |
| FillObserved | Adapter | Ledger, OMS, ITME | Broker fill identity dedupe |
| PositionReconciled | Reconciler | ITME, risk, UI | Broker truth snapshot reference |
| PositionActionProposed | ITME | Risk, OMS | Evidence, preconditions, expected risk delta |
| ProtectionConfirmed | Adapter/reconciler | ITME, audit | Broker read-back required |
| KillSwitchActivated | Risk/Operator | OMS, Fleet, ITME | Block entries; preserve authorized protection |
| MissionDebriefed | Analytics | Strategy governance | Immutable report reference |

## 8. Broker adapter and Capital.com conformance

The internal `BrokerPort` exposes capability-discovered operations, not assumptions:

- `authenticate()`, `getAccounts()`, `selectAccount()`, `getAccountSnapshot()`
- `getInstrument()`, `getMarketSnapshot()`, `subscribeQuotes()`, `getHistoricalPrices()`
- `submitOrder()`, `getOrder()`, `cancelOrder()`
- `getPositions()`, `amendProtection()`, `closePosition()`
- `getActivity()`, `getTransactions()`, `getConfirmation()`

Each adapter publishes a capability manifest by account, environment and instrument. Unsupported operations return a typed `CapabilityUnavailable`, never a silent approximation.

### 8.1 Capital.com facts and limits to verify

Official source: https://open-api.capital.com/ . The published documentation identifies separate DEMO/LIVE REST hosts, a session flow using `POST /session`, CST and X-SECURITY-TOKEN session headers, a 10-minute inactivity validity, endpoint rate limits, and a WebSocket limit of 40 instruments per connection/subscription context. WebSocket keepalive requires traffic/ping before five minutes of inactivity. Revalidate all values against the broker specification at implementation time.

Tag all unverified details `VERIFY_AGAINST_BROKER_SPEC`, especially:
- Exact order types, time-in-force and stop/limit semantics by account/instrument.
- Whether partial close is supported and its exact request semantics.
- Stop amendment guarantees and whether stop orders are broker-held.
- Complete, cursor-consistent order/fill history and immutable fill IDs.
- Idempotency/client-order-reference lookup behavior.
- Contract multipliers, currencies, minimum sizes, increments, margin and leverage by instrument.
- Streaming quote timestamps, sequencing, reconnect and subscription limits.
- Regional eligibility and instrument availability.

The current repository's `docs/CAPITAL_DEMO_ADAPTER.md` correctly identifies an important limitation: the documented deal-level DELETE close endpoint does not establish arbitrary partial-close/reduce-only semantics. Do not map partial close to full deal close. An ambiguous close remains UNKNOWN until broker positions and transaction/activity evidence reconcile it.

### 8.2 Broker order state machine

```mermaid
stateDiagram-v2
  [*] --> CREATED
  CREATED --> VALIDATING
  VALIDATING --> REJECTED
  VALIDATING --> SUBMITTING
  SUBMITTING --> ACKNOWLEDGED
  SUBMITTING --> FILLED
  SUBMITTING --> REJECTED
  SUBMITTING --> UNKNOWN
  UNKNOWN --> RECONCILING
  RECONCILING --> ACKNOWLEDGED
  RECONCILING --> PARTIALLY_FILLED
  RECONCILING --> FILLED
  RECONCILING --> CANCELLED
  RECONCILING --> REJECTED
  ACKNOWLEDGED --> PARTIALLY_FILLED
  ACKNOWLEDGED --> FILLED
  ACKNOWLEDGED --> CANCEL_PENDING
  PARTIALLY_FILLED --> FILLED
  PARTIALLY_FILLED --> CANCEL_PENDING
  CANCEL_PENDING --> CANCELLED
  CANCEL_PENDING --> FILLED
```

Timeout after transmission is not rejection. No retry is allowed until reconciliation proves no broker-side order exists and the adapter has a documented safe retry contract.

## 9. Financial risk and ITME baseline

### 9.1 Position sizing

For a CFD, the preliminary risk-budget sizing equation is:

```text
Q_risk = (E * r) / (abs(P_entry - P_stop) * M)
```

where:
- (E) = account equity in account currency;
- (r) = permitted risk fraction;
- (P_e) = expected entry price;
- (P_s) = stop price;
- (M) = contract multiplier / point value conversion.

Then constrain quantity by the minimum of:
- Risk-budget quantity;
- Leverage/notional cap;
- Available margin cap;
- Instrument maximum size;
- Strategy and portfolio exposure headroom.

Round quantity **down** to the broker size increment. If rounded quantity is below minimum size, reject; never round up to meet broker minimum. Add spread, commissions, financing, slippage and currency conversion to expected loss. The equation is not valid until the broker's instrument-specific contract economics and account-currency conversion are verified.

### 9.2 Atomic risk reservation

Available risk capacity:

```text
R_available = R_limit - R_open - R_pending - R_reserved
```

A proposed intent is accepted only if all applicable strategy, instrument, correlated-cluster, portfolio, account, margin and daily-loss constraints pass in one serialized transaction. Pending/unknown orders retain reservations. A reservation is not released because a client timed out or an API call returned an error.

### 9.3 ITME evaluation

ITME is deterministic-first. Inputs include broker-confirmed position state, bid/ask and freshness, market structure, ATR, trend/momentum, volatility regime, spread/liquidity, time-in-trade, unrealized P&L, R-multiple, MFE/MAE, thesis invalidation and portfolio constraints.

Candidate actions: `HOLD`, `TIGHTEN_STOP`, `PARTIAL_CLOSE`, `FULL_EXIT`, `NO_NEW_ENTRIES`, `ESCALATE`. Each action has reason codes, evidence references, policy version, expected risk delta, preconditions, idempotency key and broker capability requirement.

For a long position, a trailing candidate may be:

```text
Long:  S_t = max(S_(t-1), rolling_high_n - k * ATR_t)
```

For a short position:

```text
Short: S_t = min(S_(t-1), rolling_low_n + k * ATR_t)
```

where (H_{n,t})/(L_{n,t}) are rolling extrema and (k) is a versioned policy parameter. This is only a proposal: enforce tick/stop-distance rules and never widen approved risk. Confirm actual broker stop after amendment.

Use a transparent position-health score only for prioritizing review; hard invalidation and risk limits override it. Do not let an LLM calculate final size, alter risk limits, or submit orders. If AI is unavailable, deterministic ITME continues.

### 9.4 ITME action transaction

1. Read fresh broker-confirmed position and quote.
2. Validate account, deal, instrument rules and current state version.
3. Evaluate thesis, risk, and portfolio constraints.
4. Persist decision evidence and proposed action.
5. Risk-authorize and reserve/release capacity transactionally as applicable.
6. Submit a single OMS command.
7. Reconcile acknowledgement, fill and resulting position.
8. Mark protection/action complete only after broker read-back.
9. Otherwise retain UNKNOWN/PENDING state, escalate and block unsafe new entries.

## 10. Charting and analytics data contract

Use Lightweight Charts already present in the web dependency set, behind a chart adapter so the renderer remains replaceable.

Required series:
- Mid-price candles for structural analysis, derived from bid/ask only with source provenance.
- Bid and ask lines / spread band for execution context.
- Volume only when the provider's volume semantics are known; label tick/quote volume distinctly from traded volume.
- VWAP only when valid volume inputs exist.
- EMA/SMA, ATR, RSI, MACD, Bollinger Bands, Chandelier Exit and PSAR as versioned analytical overlays.
- Regime background, support/resistance and structure annotations.
- Strategy intent markers, broker-confirmed fills, stop/target levels and ITME action markers.
- Position P&L / R-multiple timeline and Black Box event cursor.

Every observation carries exchange/source timestamp, receive timestamp, instrument, bid, ask, source, sequence and quality state. Show stale/gap/disconnected states explicitly. Never draw synthetic broker prices as live quotes. Backtests must model spread, commission, financing, slippage, latency and conservative intrabar ordering; report assumptions beside results.

## 11. Strategy and engine reverse-engineering register

| Reference | Reusable pattern | Airbase target | Non-transferable limitation |
|---|---|---|---|
| NautilusTrader — https://github.com/nautechsystems/nautilus_trader | DDD, event bus, ports/adapters, Rust core, backtest/live system boundary | Domain contracts, adapter isolation, deterministic simulation | Do not import its venue assumptions or entire runtime without broker fit |
| QuantConnect LEAN — https://github.com/QuantConnect/Lean | Algorithm manager, datafeed, transaction processor, portfolio and reality models | Strategy lifecycle, transaction processing and simulation parity | Broker reality models must be Capital-specific |
| Freqtrade — https://github.com/freqtrade/freqtrade | Custom exits, trailing stop, protections, backtest ordering | ITME rule catalog, drawdown/cooldown controls | Crypto-exchange semantics and candle fill assumptions do not prove CFD behavior |
| HftBacktest — https://github.com/nkaz001/hftbacktest | Tick replay, latency and queue-position modelling | Execution-quality simulation | Queue models require relevant order-book data; do not claim HFT fidelity for Capital CFD quotes |
| Backtrader — https://github.com/mementum/backtrader | Broker abstraction, strategy lifecycle, analyzers | Research indicators and analytics | Treat as a reference/library candidate, not the live OMS authority |

Adoption process: pin commit/tag; inspect license and dependencies; produce an SBOM; map interfaces; run independent tests; benchmark; preserve attribution; document deviations. Reuse architecture and algorithms selectively. Do not merge an upstream engine into production before a sandboxed spike proves its semantics and maintenance cost.

## 12. Initial requirements and traceability baseline

| Requirement ID | Requirement | Owning domain | Implementation evidence | Acceptance test |
|---|---|---|---|---|
| ATP-SAF-001 | LIVE remains disabled by default | V, VI | env/policy/auth guard | LIVE request rejected across API, worker and adapter |
| ATP-OMS-001 | Unknown submission is reconciled before retry | IV | OMS state machine + broker reconciler | Timeout injection creates UNKNOWN and zero duplicate writes |
| ATP-RSK-001 | Portfolio risk reservation is atomic | V | durable reservation transaction | Concurrent intents cannot exceed cap |
| ATP-BRK-001 | Account/environment are broker-verified | IV | Capital adapter + account binding | Mismatched account/environment rejected |
| ATP-BRK-002 | Broker truth completeness gates settlement | IV, V | reconciler | Missing fills/orders/positions keep reservation held |
| ATP-ITME-001 | Protection is confirmed by broker read-back | IV, V | ITME + adapter | Rejected/unknown amendment never marked protected |
| ATP-ITME-002 | Partial close only when capability verified | IV | adapter capability manifest | Unsupported capability returns typed rejection |
| ATP-AI-001 | AI cannot submit broker orders or mutate limits | I, V, VI | tool permission matrix | Negative authorization tests |
| ATP-BBX-001 | Decisions and corrections are append-only | VI, VII | event/audit ledger | Replay reproduces state and correction chain |
| ATP-MD-001 | Stale market data blocks new entries | II, V | freshness policy | stale/gapped quote test |
| ATP-OPS-001 | Restart requires reconciliation before writes | IV, VI | readiness gate | restart/failover test |
| ATP-UI-001 | UI distinguishes signal, order, fill and position | I, IV | event-driven view models | state/notification acceptance test |

Every requirement must be extended in the master traceability matrix with API/event schema, database migration, UI screen, test ID, runbook and release gate. No requirement is complete based on documentation alone.

## 13. Dependency-driven implementation roadmap

| Sequence | Work package | Depends on | Exit evidence |
|---|---|---|---|
| 0 | Repository integrity, CI and branch protection | None | Exact-head CI matrix; protected main; reproducible builds |
| 1 | Code/domain audit and authority consolidation | 0 | No dual writers; service ownership and route inventory |
| 2 | DEMO account discovery and session hardening | 1 | Real DEMO account acceptance; account read-back; secure session lifecycle |
| 3 | TDP-008 broker order/position reconciliation | 2 | Complete snapshot evidence or explicit blocked settlement; discrepancy alerts |
| 4 | OMS/EMS and immutable correction/replay | 3 | Timeout, duplicate, partial-fill, correction and restart tests |
| 5 | Risk hardening and ITME protective lifecycle | 4 | Atomic reservations, fail-closed policy, broker-confirmed protection |
| 6 | Strategy SDK and isolated fleet runtime | 1, 5 | Sandboxed strategies emit intents only; no broker credentials |
| 7 | Market intelligence and research parity | 1, 6 | Point-in-time features; deterministic backtest/replay |
| 8 | Workstation, charts, notifications and Black Box | 1, 3, 5 | UI uses authoritative events; no fabricated market/account values |
| 9 | Paper/simulation and operational qualification | 2–8 | Walk-forward, fault injection, security, performance and recovery evidence |
| 10 | Independent LIVE readiness review | 9 | Broker/legal/security/ops sign-off and explicit owner authorization |

### Phase 0 acceptance

- Protect `main` with required PR reviews and required CI checks.
- Require Python tests, TypeScript typecheck, frontend build, lint, migration validation, dependency/security scans and contract tests.
- Pin dependencies and runtime versions; generate SBOM.
- Verify exact main SHA and PR head SHA on every merge.
- Preserve DEMO-only environment guard in deployment and runtime.
- Do not mark any production gate green solely because a single `test` job passed.

## 14. UI information architecture — screen inventory baseline

| Workspace | Primary screens | Primary user outcome |
|---|---|---|
| Command Center | Overview, mission status, operational health | Understand system state and authorize activity |
| Mission Control | Mission planner, approvals, event timeline | Launch/suspend missions within policy |
| Market Intelligence | Watchlist, regime map, opportunity board | Inspect validated market context |
| Strategy Fleet | Registry, detail, deployment, health | Deploy and monitor isolated strategies |
| Trading Workstation | Multi-chart, order ticket, positions | Manual/supervised trading |
| ITME Console | Position health, protection plan, action history | Review and govern active position management |
| Risk & Defense | Risk limits, exposure, drawdown, kill switch | Observe and control risk authority |
| OMS / EMS | Orders, fills, broker reconciliation | Investigate order lifecycle and broker truth |
| Black Box | Trade timeline, replay, evidence | Reconstruct every decision and execution |
| Research | Strategy lab, backtest, walk-forward, comparison | Validate strategies without live authority |
| AI Control | Agent registry, permissions, evaluations | Govern advisory models and tools |
| Operations | Broker/accounts, alerts, audit, health, settings | Maintain secure operational readiness |

The approved V2 design specification remains the visual and interaction authority. Screen inventory changes require a versioned design change and traceability update.

## 15. Open decisions / verification register

- `VERIFY_AGAINST_BROKER_SPEC`: all Capital.com order, stop, close, partial-close, history completeness, fill identity, streaming and instrument economics.
- `VERIFY_IN_REPOSITORY`: all TypeScript API routes for any LIVE-capable code path; prove that environment selection cannot activate writes while LIVE is unauthorized.
- `VERIFY_IN_REPOSITORY`: current branch protection and required checks; the captured main branch metadata reported protection disabled.
- `VERIFY_IN_DEPLOYMENT`: hosted service count, secret injection, network policy, backup/restore and sleep/restart behavior.
- `DECIDE_BY_ADR`: final single-authority placement if/when Python core is migrated to Rust/TypeScript.
- `DECIDE_BY_ADR`: production OIDC provider, KMS/HSM service, session revocation and credential rotation.
- `DECIDE_BY_BENCHMARK`: event transport, time-series store, analytical store and any Rust hot-path extraction.
- `DECIDE_BY_VALIDATION`: strategy universe, numerical risk limits, timeframes, slippage/commission/financing models and walk-forward protocol.

## 16. Definition of done

A component is not “done” until it is:
1. Specified with owner, interface, state machine and failure semantics.
2. Implemented on a reviewable branch.
3. Covered by unit, integration and contract tests.
4. Validated against broker truth where applicable.
5. Observable through logs, metrics and traces.
6. Documented with runbook and rollback.
7. Linked to requirements and ADRs.
8. Included in an exact-commit CI result.
9. Explicitly classified as designed, implemented, tested, integrated, DEMO-accepted or LIVE-approved.

**Current platform classification remains DEMO-stage / not LIVE-authorized.**

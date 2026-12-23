<!-- Archival source baseline. Product branding normalized to Airbase Trader Pro on 2026-12-23; technical wording otherwise preserved. The consolidated governing specifications are in ../docs/. -->

Airbase Trader Pro — Full-System Development Plan
Airbase Trader Pro evolves the existing platform into a deterministic, event-driven, institution-grade automated CFD and multi-asset trading operating system engineered around Capital.com (DEMO and LIVE), bounded Gemini intelligence, durable Cloud SQL PostgreSQL persistence, and a unified flight-deck cockpit. It transforms single-loop trading automation into an auditable four-hub command platform where every strategy lifecycle transition, risk reservation, order state mutation, and active trade adjustment is deterministically verified and cryptographically reconstructible.

User Review & Confirmed Baseline Decisions

Unified Four-Hub Architecture: The cockpit is organized into four cohesive operational hubs—Airbase Command, Airbase Intelligence, Airbase Fleet, and Airbase Defense—backed by shared execution, telemetry, and documentation infrastructure.
Five Operational Modes: Full governance across SURVEILLANCE (read-only telemetry), SIMULATION (historical/replay research), PAPER_OPERATIONS (live Capital.com prices routed to an isolated virtual ledger), ASSISTED (broker DEMO/LIVE proposals requiring explicit clearance), and AUTONOMOUS (policy-gated execution within strict risk limits).
Multi-Chart & Customizable Workspace: Interactive multi-chart layouts (1x1, 2x1, 2x2), persistent technical drawing tools (trendlines, horizontal levels, Fibonacci retracements, Risk/Reward boxes), resizable panel presets, and full workspace JSON import/export.
In-App & Repository Documentation Suite: Every architectural contract, C4 diagram, risk formula, Capital.com integration specification, and operator workflow is delivered both as a version-controlled repository documentation suite and inside an interactive in-app workbench with contextual tooltips and Black Box trade reconstruction.
Preserved Safety Invariants: Existing deterministic quantitative math, fail-closed Active Trade Management, Capital.com conformance, Firebase operator authentication, and zero-synthetic-quote enforcement remain foundational invariants across all hubs.
1. Overview & Core Concept
Airbase Trader Pro treats multi-strategy algorithmic trading like a modern tactical airbase: autonomous research intelligence feeds isolated strategy squadrons, deterministic risk defense enforces strict operational boundaries before any capital is committed, and an idempotent execution controller reconciles every action against authentic broker state.

The platform is governed across four integrated domain hubs:

Airbase Command (Operations & Mission Control): The primary flight-deck mission control center for monitoring live account equity/margin, open broker and paper positions, operational mode posture, strategy mission queues, audio alert preferences, and customizable multi-panel layouts.

Airbase Intelligence (Market Radar, Multi-Chart Workstation & Event Risk): High-density market surveillance combining real-time Capital.com streaming quotes, freshness diagnostics (FRESH, DELAYED, STALE, MISSING, INVALID, RECOVERING), multi-asset correlation heatmaps, multi-chart technical workspaces with persistent annotations, and schema-validated Gemini macro/regime briefings.

Airbase Fleet (Isolated Strategy Runtime, Governance & Attribution): Independent strategy squadron orchestration across a deterministic 16-state governance lifecycle (from DRAFT and BACKTEST_RUNNING through PAPER_ACTIVE and LIVE_ACTIVE to EMERGENCY_HALTED), walk-forward backtesting, performance attribution, and specialized squadron agent telemetry.

Airbase Defense (4-Level Risk Authority, OMS/EMS, Black Box & Documentation Workbench): Centralized non-bypassable risk enforcement, atomic multi-strategy capacity reservations, per-strategy and global kill switches, broker reconciliation, tamper-evident Trade Black Box timeline reconstruction, post-mission debriefing, and the interactive engineering & operator manual workbench.

2. User Experience & Visual Design

Unified Four-Hub Flight-Deck Layout
Navigation switches smoothly across the four core hubs and their focused sub-workspaces without dropping live streaming context, open chart workspaces, or alert state:

Persistent Top Command Bar: Displays unmistakable environment & mode posture (SURVEILLANCE, SIMULATION, PAPER, DEMO, and high-contrast warning LIVE status), active account equity/margin/free-margin in crisp tabular numerals, stream freshness & broker link health, theme switcher (dark flight-deck default with high-contrast light mode), guided onboarding/help launcher, and an always-reachable Global Kill Switch.

Airbase Command Hub: Customizable operational grid uniting open position management with live Active Trade Management (HOLD, LOCK_BREAKEVEN, TRAIL_STOP, PARTIAL_SECURE, EXIT_PROTECT_GAINS) badges, active mission progress, configurable audio alert rules, and quick-switch workspace layout presets.

Airbase Intelligence Hub: Multi-asset watchlist with canonical instrument normalization, correlation & session/volatility matrices, macro event-risk advisories, and a Multi-Chart Workstation supporting synchronized 1x1, 2x1, and 2x2 grids, custom timeframes, technical indicators, persistent drawing overlays (trendlines, price lines, Fibonacci zones, Risk/Reward overlays), and one-click JSON workspace export/import.

Airbase Fleet Hub: Visual 16-state Strategy Lifecycle board with controlled promotion gates, isolated Strategy Fleet health matrix, per-strategy circuit-breaker toggles and emergency halt controls, deterministic Backtest & Walk-Forward Validation lab, and strategy performance attribution breakdown.

Airbase Defense Hub: 4-Level Risk Authority dashboard (Platform, Portfolio, Strategy, Trade levels) with real-time exposure headroom meters, live Risk Reservation ledger, Capital.com DEMO/LIVE credential connectors, broker vs. platform reconciliation resolver, Black Box Trade Reconstruction Explorer (step-by-step cryptographic timeline for any historical or active trade), Mission Debrief Generator, and the Engineering Docs & Operator Manual Workbench.

Visual Discipline & Operator Ergonomics
Surface Hierarchy & Color Discipline: Dark obsidian cockpit surfaces with crisp single-pixel hairline borders and dedicated semantic colors (cyan for active telemetry, emerald only for broker-verified confirmations, amber for stale data or advisory boundaries, crimson for risk blocks and kill switches), mirrored by an accessible light cockpit mode.

Tabular Precision & Restraint: Monospaced tabular figures on every tick, spread, size, margin, latency metric, and P&L readout eliminate numeric jitter during high-frequency streaming. Static labels stay un-pilled and readable, avoiding decorative blinking indicators.

Contextual Help & Guided Onboarding: Inline operator tooltips explain risk formulas, regime states, minimum stop distances, and promotion gates directly beside controls, paired with a dismissible guided walkthrough for first-time cockpit setup.

3. Key Product Decisions & Trade-Offs
Five-Mode Execution Plane Isolation: Separating SURVEILLANCE, SIMULATION, and PAPER_OPERATIONS from broker-mutating ASSISTED and AUTONOMOUS modes prevents experimental strategies from accidentally placing real orders. In Paper and Simulation modes, authentic live Capital.com ticks and real historical bars drive a dedicated server-side virtual ledger (simulating realistic spread, slippage, margin lock, and ITME stop updates) while physically blocking broker write endpoints. Controlled mode promotion requires passing quantitative validation thresholds and Release Gate F checks before LIVE activation.

Event-Driven Domain Contracts Inside a Modular Runtime: All cross-domain interactions—market ticks, regime updates, strategy signals, risk reservations, order mutations, and Black Box hashes—emit typed, versioned event envelopes carrying correlationId and causationId identifiers. Running this over an in-memory pub/sub coordinator backed by durable PostgreSQL outbox/audit tables delivers deterministic ordering, event replay, dead-letter visibility, and sub-second latency without premature microservice sprawl.

Atomic Capacity Reservations Ahead of Execution: When multiple strategies fire concurrently, naive sequential balance checks risk double-spending free margin. Airbase Defense therefore issues short-lived atomic capacity reservations tied to the trade plan hash prior to broker submission, automatically committing on fill or releasing on rejection, expiry, or cancellation.

Tiered Kill Switches & Fail-Closed ITME: Alongside the global emergency kill switch (which cancels working orders and optionally flattens positions), operators and automated circuit breakers can trip per-strategy kill switches independently so one misbehaving strategy halts without disturbing healthy positions. Meanwhile, the Intelligent Trade Management Engine (ITME) strictly filters stale data, respects broker minimum stop distances and tick steps, and rejects any unvalidated adjustment.

Adversarial AI Guardrails: Gemini models assist solely with structured macro regime digests, chart-context narrative annotations, and automated Mission Debrief summaries under strict schema validation. AI components have zero network path or permission to modify risk ceilings, strategy enablement, account mode, or order execution.

4. Technical Architecture & Data Strategy

System Dataflow & Four-Hub Control Plane
Text
┌──────────────────────────────────────────────────────────────────────────────┐
│                 Airbase Trader Pro Cockpit (4 Operational Hubs)            │
│   Command (Ops/Audio) • Intelligence (Multi-Chart) • Fleet • Defense/Docs    │
└───────────────────────────────┬──────────────────────────┬───────────────────┘
                                │ Authenticated REST       │ Real-Time WS
┌───────────────────────────────▼──────────────────────────▼───────────────────┐
│                API Edge Gateway, RBAC & Mode Enforcement Guard               │
│     Firebase Auth Verification • Mode Policy Gate • Input Validation         │
└───┬───────────────────────┬───────────────────────────┬──────────────────────┘
    │                       │                           │
┌───▼──────────────────┐ ┌──▼───────────────────────┐ ┌─▼──────────────────────┐
│  Airbase Fleet &     │ │   Airbase Defense &      │ │  Dual Execution Plane  │
│  Intelligence Core   │ │   Risk Authority (L1-L4) │ │  & Reconciliation Loop │
│ • 16-State Lifecycle │ │ • Atomic Reservations    │ │ • Paper/Sim Ledger     │
│ • Quant & ITME Core  │ │ • Per-Strategy/Global KS │ │ • Capital.com OMS/EMS  │
│ • Gemini Advisory    │ │ • Black Box SHA-256 Log  │ │ • Latency & Diff Check │
└───────────┬──────────┘ └────────────┬─────────────┘ └─────────┬──────────────┘
            │                         │                         │
            └─────────────────────────┼─────────────────────────┘
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│           Typed Event Bus + Durable Persistence & External Adapters          │
│  • Event Envelope Bus (Correlation/Causation, Replay Buffer, Dead-Letter)    │
│  • Cloud SQL PostgreSQL (Decimal NUMERIC Precision, Outbox, Black Box Chain) │
│  • Capital.com Broker Adapter (Isolated DEMO/LIVE Sessions + Real Streams)   │
│  • Gemini Intelligence Adapter (Strict Schema Advisory Summaries Only)       │
└──────────────────────────────────────────────────────────────────────────────┘
Key Subsystems & Quantitative Contracts
10-Stage Deterministic Execution & Latency Telemetry: Every signal flows cleanly through market freshness verification, regime classification, deterministic plan sizing, SHA-256 plan hashing, atomic risk reservation, mode routing (Paper Ledger vs. Capital.com DEMO/LIVE), idempotent order persistence, confirmation tracking, reconciliation verification, and Black Box chaining—with live p50/p95/p99 latency stage metrics exposed in Airbase Defense.

Paper & Simulation Virtual Execution Ledger: Evaluates virtual market, stop, and trailing updates exclusively against genuine Capital.com bid/ask quotes or historical OHLCV replay bars, tracking simulated spread costs, margin utilization, R-multiples, and equity curves separately from real broker equity.

Persistent Multi-Chart Workspaces & Drawing Storage: Layout geometry (1x1, 2x1, 2x2), chart symbol/timeframe bindings, indicator configurations, and annotated drawings persist per operator profile and support lossless JSON export/import validation.

Tamper-Evident Black Box & Mission Debriefing: Every trade lifecycle links initial market context, strategy signal rationale, canonical plan hash, risk check verdicts, order transitions, ITME stop/partial actions, and final P&L attribution into a hash-chained timeline viewable interactively and exportable as structured mission debriefs.

Version-Controlled & In-App Documentation Suite: Delivers synchronized Markdown specifications covering System Requirements (SRS), Architecture Design + C4 Mermaid diagrams (SAD), Domain Responsibility Matrix, Architecture Decision Records (ADRs), Database & Event Contracts, Capital.com Conformance, OMS/Risk/ITME Formulas, UI Inventory, Master 8-Phase Roadmap, and a complete Operator Manual—indexed cleanly inside the in-app Documentation Workbench.

Security Posture
Strict Server-Side Credential Isolation: Capital.com credentials, encrypted session tokens (CST / X-SECURITY-TOKEN), and Gemini keys exist exclusively on the server and are masked in all logs, diagnostics, and browser responses.

Authentication & Promotion Gates: Operator APIs and real-time streams require verified Firebase authentication; transitions from PAPER_OPERATIONS or DEMO into LIVE ASSISTED/AUTONOMOUS modes require Release Gate F readiness verification and explicit owner authorization.

Fail-Closed Validation & Input Boundaries: All REST requests, workspace JSON imports, event payloads, and AI outputs undergo strict schema parsing; any invalid payload, missing reservation, or stale quote forces deterministic rejection rather than partial execution.
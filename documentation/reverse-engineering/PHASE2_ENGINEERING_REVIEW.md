# Reverse-engineering review — execution and research foundations

**Review scope:** architecture patterns relevant to TDP-001 Phase 2 and the next execution/data milestones.  
**Review date:** 2026-12-22.  
**Code reuse:** none. This is an architectural study only; no upstream source code has been copied.

## 1. NautilusTrader

Sources:
- https://nautilustrader.io/docs/latest/concepts/architecture/
- https://nautilustrader.io/docs/latest/concepts/overview/
- https://nautilustrader.io/docs/latest/concepts/execution/

Observed patterns:
- Domain-driven design, event-driven architecture, typed messaging, ports-and-adapters, and crash-only recovery.
- A shared kernel coordinates data, execution, risk, portfolio, messaging, and lifecycle.
- Risk validation precedes execution-client routing.
- Reconciliation is an explicit execution concern; the engine tracks reconciliation state rather than assuming transport acknowledgements are complete truth.
- Backtest, sandbox, and live contexts share core contracts, but live transport, timing, persistence and venue behavior remain distinct operational risks.

Airbase decisions:
- Preserve the strategy -> deterministic risk -> OMS -> broker-adapter boundary.
- Keep broker adapters outside the domain core.
- Treat broker reconciliation and startup recovery as first-class bounded contexts.
- Use typed, immutable order events and correlation IDs.
- Do not adopt a Rust core until profiling demonstrates a real bottleneck; Python remains the initial control plane and service implementation.

## 2. QuantConnect LEAN

Sources:
- https://www.quantconnect.com/docs/v2/lean-engine/getting-started
- https://www.quantconnect.com/docs/v2/writing-algorithms/key-concepts/algorithm-engine

Observed patterns:
- Engine functionality is divided into replaceable plugins for result processing, datafeed sourcing, transaction processing, real-time event management, and algorithm-state setup.
- Brokerage transaction handling is separate from algorithm logic.
- Environment configuration selects which concrete infrastructure implementations are active.

Airbase decisions:
- Keep market data, execution, lifecycle, reporting and state setup behind explicit ports.
- Select Demo/Live adapters through verified account metadata and server-side configuration, not a frontend label.
- Keep execution environment selection out of strategy code.

## 3. Freqtrade

Source:
- https://www.freqtrade.io/en/stable/strategy-101/

Observed patterns:
- Strategy signals and order callbacks are distinct lifecycle concerns.
- Dry-run/forward testing tracks would-be trades against real-time data without submitting exchange orders.
- Its documentation explicitly warns that backtests can be inaccurate and describes lookahead and recursive analysis tools.

Airbase decisions:
- Add a shadow/dry-run mode that exercises strategy, risk, OMS intent creation and monitoring without broker submission.
- Require lookahead/leakage checks and forward/shadow validation before a strategy can be approved.
- Keep strategy callbacks unable to reach broker credentials or transport.

## 4. Backtrader

Sources:
- https://www.backtrader.com/docu/cerebro/
- https://www.backtrader.com/docu/strategy/
- https://www.backtrader.com/docu/operating/

Observed patterns:
- Cerebro orchestrates feeds, strategies, observers, analyzers, writers and broker simulation.
- Strategy lifecycle includes initialization and warm-up phases before normal evaluation.
- Closed-bar processing and next-bar execution semantics are explicit; a signal on a completed bar must not be filled retroactively on that same bar.

Airbase decisions:
- The Indicator SDK must declare warm-up/history requirements.
- Backtest engine must model event time, bar-close availability, spread, slippage, fees and fill timing.
- Strategy and indicator lifecycle contracts must make readiness/warm-up state explicit.

## 5. Consolidated Airbase target map

```mermaid
flowchart LR
    MD[Market Data + Quality] --> FE[Feature / Indicator Engine]
    FE --> STR[Strategy Runtime]
    STR --> INT[Trade Intent]
    INT --> RISK[Deterministic Risk Gate]
    RISK --> OMS[OMS + Idempotency]
    OMS --> OB[Transactional Outbox]
    OB --> SIM[Simulated Broker]
    SIM --> REC[Reconciliation]
    REC --> LED[Order / Fill / Position Ledger]
    LED --> PORT[Portfolio + Risk Monitoring]
    ML[Research Models] -. advisory features only .-> STR
    ML -. no authority .-> RISK
```

## 6. License and provenance policy

This review does not authorize copying code. Before any implementation is adapted from an upstream repository:
1. Pin an exact commit/tag and capture its source URL.
2. Read the license at that exact revision and identify SPDX expression.
3. Check file-level notices, dependencies, transitive licenses, and attribution obligations.
4. Prefer clean-room reimplementation of ideas when license compatibility is unclear.
5. Record copied files and notices in a provenance register.

No upstream license is asserted by this document; license compatibility remains **unverified** until an exact revision is selected and reviewed.

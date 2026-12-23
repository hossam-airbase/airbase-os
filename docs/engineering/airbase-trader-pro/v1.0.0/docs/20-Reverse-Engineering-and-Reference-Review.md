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

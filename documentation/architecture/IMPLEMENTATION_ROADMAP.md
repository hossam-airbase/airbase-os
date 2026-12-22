# Airbase OS — implementation and research roadmap

## Delivery sequence

| Track | Scope | Exit gate |
|---|---|---|
| TDP-001 Phase 2 | PostgreSQL schema, durable order/outbox, idempotency, simulated reconciliation | Concurrency and crash-window tests pass |
| TDP-001 Phase 3 | Leased outbox worker, retry policy, durable broker simulator, lifecycle shutdown barrier | Restart and worker-race tests pass |
| TDP-001 Phase 2.1 | Leased outbox dispatcher, durable simulated broker, restart and duplicate-delivery recovery | PostgreSQL worker-claim, crash-window and restart tests pass |
| TDP-002 | Account/instrument snapshots, market-data quality, historical sync | Gap/replay and stale-data tests pass |
| TDP-003 | Position ledger, fills, fees, financing, realized/unrealized P&L | Broker-vs-ledger reconciliation passes |
| TDP-004 | Independent risk engine, portfolio exposure, drawdown and kill-switch policies | Property tests and fault injection pass |
| TDP-005 | Strategy/indicator SDK and isolated research runtime | Sandbox escape and deterministic replay tests pass |
| TDP-006 | Backtest, walk-forward, Monte Carlo and shadow execution | Cost-aware out-of-sample acceptance |
| TDP-007 | Capital.com demo adapter | Official API contract and demo certification |
| TDP-008 | Live authorization, seven-business-day entry lease, persistent position-management authority | Independent security and operational sign-off |
| TDP-009 | Controlled live pilot | Explicit owner authorization and limited risk budget |

## Neural-network research map

Do not make neural networks a prerequisite for the execution core. Build the deterministic trading and risk foundation first.

Candidate research modules:
- Market regime classifier: trend/range/high-volatility/liquidity-stress probabilities.
- Volatility/distribution forecaster: forecast distributions rather than a single point estimate.
- Execution-cost estimator: spread, slippage, financing and liquidity cost forecasts.
- Anomaly detector: stale feeds, abnormal spreads, price jumps and broker/data divergence.
- Strategy allocator: rank validated strategies using net expectancy, drawdown, correlation and capacity constraints.

Every model must be benchmarked against simple baselines (no model, moving-average/regime rules, historical volatility). Require out-of-sample improvement after all costs, stability across regimes, calibrated uncertainty, and an operational fallback. Neural-network output must never override deterministic risk limits.

## Reverse-engineering register

Study architecture and tests, not unlicensed code copying. Pin each reviewed source to a release/commit and inspect its actual license before adapting implementation.

| Project | Patterns to examine | Airbase adaptation |
|---|---|---|
| NautilusTrader | Event-driven engine, execution/risk separation, adapters, deterministic backtest/live parity | Bounded contexts, event contracts, broker adapter isolation |
| QuantConnect LEAN | Brokerage abstractions, algorithm lifecycle, pluggable data/transaction handlers | Instrumented adapter ports and lifecycle orchestration |
| Freqtrade | Strategy interface, dry-run, protections, configuration validation | Strategy SDK, demo/shadow gates, protection policy |
| Backtrader | Datafeed/indicator/strategy/broker separation | Indicator and strategy contracts, deterministic historical replay |

For each review, record repository URL, exact commit/tag, review date, license file and SPDX identifier, modules/tests examined, useful design patterns, rejected patterns, and any code copied (none without legal approval). License identifiers above are not assumed current; verify the exact pinned revision before reuse.

## Real-money readiness is a gated process

A green unit-test suite is not authorization to trade. The live gate requires broker API contract verification, demo operation, independent reconciliation, position protection, persistent management authority, authorization expiry semantics, secure secret handling, incident response, disaster recovery, kill-switch drills, and explicit user activation. No phase should auto-enable live trading.

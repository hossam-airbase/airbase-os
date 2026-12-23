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

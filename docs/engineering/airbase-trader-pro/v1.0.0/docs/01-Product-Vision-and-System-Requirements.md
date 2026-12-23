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

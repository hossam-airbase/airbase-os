<!-- Archival source baseline. Product branding normalized to Airbase Trader Pro on 2026-12-23; technical wording otherwise preserved. The consolidated governing specifications are in ../docs/. -->

# **AIRBASE TRADER PRO — Operating System for Autonomous Intelligent Trading**

## **Master Architecture, Research & Engineering Blueprint**

**Project classification:** Institutional-grade algorithmic trading infrastructure\
**Initial broker:** Capital.com\
**Initial asset class coverage:** FX, indices, commodities, shares, cryptocurrencies, bonds and interest rates\
**Execution model:** Real-time, API-driven, intraday CFD trading\
**AI integrations:** OpenAI (ChatGPT) and Google Gemini\
**Primary objective:** Intelligent trade execution, continuous position management, capital preservation and statistically validated profitability.

# **1. Executive vision**

If I were responsible for engineering Airbase Trader Pro, I would approach it as the development of a professional electronic trading platform rather than an ordinary automated trading application.

The fundamental architectural decision would be this:

**Airbase must be a trading operating system, not a signal generator.**

A conventional trading bot generally follows a relatively simple process:

1. Identify a trading opportunity.
2. Generate a BUY or SELL signal.
3. Execute an order.
4. Optionally place a stop-loss and take-profit.
5. Wait for the position to close.

That is insufficient for the system you have described.

Airbase must continuously evaluate the market, the portfolio, the execution environment and the evolving condition of every open position.

Its responsibility does not end when an order is executed. In fact, that is where one of its most important responsibilities begins.

### **The Airbase trading philosophy**

Every position should be treated as an independently managed trading operation with:

- An initial trading thesis.
- A quantified probability and expected-value assessment.
- A predefined risk budget.
- An execution strategy.
- A dynamic stop-loss policy.
- A profit-protection strategy.
- An adaptive exit strategy.
- Continuous market-condition monitoring.
- A clearly defined invalidation condition.
- A complete execution and decision history.

The system must continuously answer five questions:

1. Should we enter this market?
2. Should we maintain the current position?
3. Should we modify its protection?
4. Should we reduce or increase exposure?
5. Should we close the position?

The objective is not to maximize the number of trades or the percentage of winning trades.

It is to maximize risk-adjusted, net-of-cost trading performance while controlling drawdowns and preserving capital.

**Important engineering distinction:** No architecture, AI model or trading algorithm can guarantee profitability. Airbase must prove its edge through out-of-sample testing, realistic execution simulation and controlled live deployment. A sophisticated position manager cannot compensate for a strategy with negative expectancy.

# **2. Foundational engineering principles**

I would establish the following non-negotiable principles before implementing any trading strategy.

| Principle             | Engineering requirement                                 |
| --------------------- | ------------------------------------------------------- |
| Capital preservation  | Risk limits enforced independently of AI                |
| Execution reliability | Orders must be reconciled with broker state             |
| Deterministic safety  | Critical trading decisions must be reproducible         |
| Intelligence          | AI assists analysis and interpretation                  |
| Transparency          | Every decision must be explainable and recorded         |
| Adaptability          | Strategies respond to changing market regimes           |
| Modularity            | Brokers, models and strategies are interchangeable      |
| Observability         | Every component exposes operational metrics             |
| Security              | Credentials, sessions and trading permissions protected |
| Resilience            | Recovery from network failures and process restarts     |

### **The most important architectural separation**

Airbase should have two distinct decision-making layers.

**Layer A — Deterministic Trading and Risk Infrastructure**

Responsible for:

- Position sizing.
- Exposure calculations.
- Stop-loss validation.
- Margin checks.
- Order validation.
- Execution constraints.
- Maximum daily loss.
- Maximum portfolio drawdown.
- Emergency liquidation.
- Broker reconciliation.

**Layer B — Intelligent Trading Infrastructure**

Responsible for:

- Market interpretation.
- Strategy selection.
- Market-regime classification.
- Opportunity identification.
- Trade-quality assessment.
- Position-management recommendations.
- Exit-condition analysis.

The AI layer can recommend an action, but it must never bypass the deterministic risk layer.

This separation is fundamental. An AI model can misunderstand a market condition, return malformed output, become unavailable or produce contradictory recommendations. None of those failures should be capable of disabling capital protection.

# **3. Overall Airbase Trader Pro architecture**

I would use a modular, event-driven architecture with independently deployable services and a central trading orchestration layer.

The architecture should support Capital.com initially without becoming permanently dependent on Capital.com.

## **3.1 High-level architecture**

```mermaid

flowchart TB
    U["Airbase Control Center"]
    API["API Gateway and Identity"]
    CORE["Airbase Core Orchestrator"]

    subgraph INTELLIGENCE["Intelligence Layer"]
        AI["AI Model Gateway"]
        REGIME["Market Regime Engine"]
        SIGNAL["Opportunity Detection"]
        STRAT["Strategy Engine"]
        PM["Position Management Engine"]
    end

    subgraph TRADING["Trading Infrastructure"]
        DATA["Market Data Engine"]
        NORMAL["Market Data Normalizer"]
        RISK["Risk Management Engine"]
        OMS["Order Management System"]
        EXEC["Execution Management System"]
        RECON["Broker Reconciliation"]
    end

    subgraph CONNECTORS["External Integrations"]
        CAP["Capital.com Adapter"]
        FUTURE["Future Broker Adapters"]
        GPT["ChatGPT"]
        GEM["Gemini"]
    end

    subgraph STORAGE["Data Infrastructure"]
        TS["Time-Series Database"]
        DB["PostgreSQL"]
        CACHE["Redis"]
        BUS["Event Bus"]
        AUDIT["Immutable Audit Ledger"]
    end

    U --> API --> CORE
    CORE --> AI
    AI --> GPT
    AI --> GEM
    CORE --> REGIME
    REGIME --> SIGNAL
    SIGNAL --> STRAT
    STRAT --> PM
    PM --> RISK
    RISK --> OMS
    OMS --> EXEC
    EXEC --> CAP
    CAP --> RECON
    RECON --> PM

    CAP --> DATA
    DATA --> NORMAL
    NORMAL --> REGIME
    NORMAL --> TS

    CORE <--> BUS
    OMS <--> BUS
    PM <--> BUS
    RISK <--> BUS
    BUS --> DB
    BUS --> CACHE
    BUS --> AUDIT
    FUTURE -.-> EXEC

```

The diagram represents logical responsibilities, not necessarily separate physical servers.

For the first release, I would avoid creating dozens of microservices prematurely. A modular application with clear domain boundaries is more manageable. Components that require independent scaling, availability or deployment can become services later.

## **3.2 Core architectural domains**

| Domain               | Responsibility                                   |
| -------------------- | ------------------------------------------------ |
| Identity & Access    | Authentication, authorization, MFA               |
| Broker Integration   | Broker protocols and account connectivity        |
| Market Data          | Prices, candles, order-book data where available |
| Market Intelligence  | Indicators, features and market conditions       |
| Strategy Management  | Strategy definitions and selection               |
| AI Orchestration     | Model routing and controlled AI analysis         |
| Risk Management      | Capital and exposure protection                  |
| Position Management  | Continuous trade supervision                     |
| Order Management     | Order lifecycle and state                        |
| Execution Management | Broker order submission and modification         |
| Portfolio Management | Equity, margin and exposure                      |
| Backtesting          | Historical strategy evaluation                   |
| Simulation           | Realistic execution simulation                   |
| Observability        | Logs, metrics, alerts and tracing                |
| Audit                | Reproducible trading decision history            |
| Administration       | Configuration and system controls                |

Each domain should have an explicit contract, ownership of its data and documented failure behavior.

# **4. Trading engine: the heart of Airbase**

This is where I would invest the greatest engineering and quantitative research effort.

I would not build one giant algorithm containing all trading logic.

Instead, I would develop a collection of specialized engines coordinated by a central trading orchestrator.

## **4.1 Engine architecture**

| Engine                        | Primary function                            |
| ----------------------------- | ------------------------------------------- |
| Market Intelligence Engine    | Understand market conditions                |
| Market Regime Engine          | Classify market behavior                    |
| Liquidity Analysis Engine     | Evaluate liquidity and execution conditions |
| Volatility Engine             | Measure current and expected volatility     |
| Trend Engine                  | Identify directional structure              |
| Momentum Engine               | Evaluate directional strength               |
| Mean Reversion Engine         | Identify statistical reversals              |
| Breakout Engine               | Detect volatility expansion and breakouts   |
| Strategy Selection Engine     | Select suitable strategies                  |
| Entry Optimization Engine     | Determine entry conditions                  |
| Position Sizing Engine        | Calculate permissible exposure              |
| Trade Management Engine       | Supervise open positions                    |
| Exit Optimization Engine      | Determine optimal exit conditions           |
| Portfolio Risk Engine         | Control aggregate exposure                  |
| Execution Optimization Engine | Reduce execution costs and slippage         |
| Performance Analytics Engine  | Measure strategy effectiveness              |

The engines should communicate through typed events and versioned decision contracts.

## **4.2 Market regime detection**

One of the most important decisions is determining what kind of market Airbase is currently trading.

A strategy that works well during a trending market may perform poorly during sideways consolidation.

I would implement a market-regime classifier with the following initial classifications:

1. Strong bullish trend.
2. Weak bullish trend.
3. Strong bearish trend.
4. Weak bearish trend.
5. Sideways consolidation.
6. High-volatility expansion.
7. Low-volatility compression.
8. News-driven volatility.
9. Unstable or abnormal market conditions.

Possible inputs:

- ADX.
- ATR.
- Moving-average slopes.
- Price structure.
- RSI.
- MACD.
- Bollinger Band width.
- Realized volatility.
- Volume or tick activity, where available.
- Spread behavior.
- Rate of price change.
- Multi-timeframe alignment.

Advanced versions could incorporate:

- Hidden Markov Models.
- Bayesian regime inference.
- Gaussian Mixture Models.
- Change-point detection.
- Online statistical learning.

**Important:** Regime classification must include confidence and uncertainty. If the system cannot reliably classify a market, it should be able to select a conservative strategy or refuse to trade.

## **4.3 Strategy selection engine**

The strategy selection engine should not simply choose the strategy with the highest historical win rate.

It should evaluate:

- Current market regime.
- Expected net profitability.
- Drawdown characteristics.
- Spread and commission.
- Historical execution quality.
- Market volatility.
- Strategy degradation.
- Current portfolio exposure.
- Correlation with existing positions.

A strategy's expected value can be represented as:

\\[ EV = P_w \times \overline{W} - P_l \times \overline{L} - C \\]

Where:

- \\(P_w\\): Probability of a winning trade.
- \\(P_l\\): Probability of a losing trade.
- \\(\overline{W}\\): Average winning outcome.
- \\(\overline{L}\\): Average losing outcome.
- \\(C\\): Total expected trading costs.

The strategy should only be eligible when its expected net return is positive and sufficiently robust under uncertainty.

A positive historical EV is not proof of a future edge.

# **5. The most important component: Intelligent Position Management**

This is the defining feature of Airbase.

I would develop a dedicated **Autonomous Position Management Engine (APME)**.

It should operate independently of the signal-generation process.

Its responsibility is to continuously evaluate every open position and manage it according to its current market conditions and original trading thesis.

## **5.1 Position lifecycle**

```mermaid

stateDiagram-v2
    [*] --> Candidate
    Candidate --> RiskValidation
    RiskValidation --> Rejected: Risk failed
    RiskValidation --> Approved: Risk passed
    Approved --> EntryPending
    EntryPending --> Open: Broker confirms
    EntryPending --> Reconciliation: Timeout or uncertain result
    Reconciliation --> Open: Position found
    Reconciliation --> EntryPending: Safe retry established
    Reconciliation --> Failed: No execution
    Open --> Monitoring
    Monitoring --> Adjusting: Management action
    Adjusting --> Monitoring
    Monitoring --> Reducing: Partial close
    Reducing --> Monitoring
    Monitoring --> ExitPending: Exit condition
    ExitPending --> Closed: Broker confirms
    ExitPending --> Reconciliation: Uncertain execution
    Closed --> PerformanceAnalysis
    PerformanceAnalysis --> [*]
    Rejected --> [*]
    Failed --> [*]

```

## **5.2 Position management capabilities**

I would divide position management into specialized modules.

**A. Initial protection**

Immediately after a confirmed entry:

- Validate the actual executed price.
- Calculate actual position risk.
- Verify the broker-side stop-loss.
- Verify the intended take-profit.
- Confirm the position size and direction.
- Record the initial trading thesis.

A position should not be considered safely established merely because the order submission request returned successfully.

**B. Adaptive stop-loss management**

The system should support several stop-management algorithms:

| Method               | Application                              |
| -------------------- | ---------------------------------------- |
| ATR-based stop       | Volatility-adjusted protection           |
| Structure-based stop | Beyond relevant market structure         |
| Swing-point stop     | Protects against structural invalidation |
| Chandelier Exit      | Volatility-adjusted trailing             |
| Parabolic SAR        | Adaptive trailing                        |
| Time-based stop      | Limits unproductive exposure             |
| Thesis invalidation  | Exits when original reasoning fails      |

The engine should choose an appropriate policy according to the strategy and market regime.

**C. Break-even management**

A common mistake in automated systems is moving the stop-loss to break-even too early.

Airbase should only consider break-even protection when the trade has demonstrated sufficient favorable movement relative to its volatility, execution costs and market structure.

For example:

\\[ R = \frac{\text{Current unrealized profit}} {\text{Initial monetary risk}} \\]

A strategy may specify that break-even becomes eligible at a particular R-multiple, but this threshold must be calibrated and tested rather than assumed universally.

**D. Trailing profit protection**

The system should progressively protect accumulated profits without unnecessarily restricting a position's ability to develop.

Possible policies:

- ATR trailing.
- Swing-high/swing-low trailing.
- Structure-based trailing.
- Chandelier trailing.
- Volatility-adaptive trailing.
- Strategy-specific trailing.

The system must avoid repeatedly modifying stops without meaningful improvement.

**E. Partial profit realization**

Airbase should support staged profit realization.

For example, a hypothetical position could be managed as follows:

| Stage               | Action                  |
| ------------------- | ----------------------- |
| Initial position    | 100% exposure           |
| First objective     | Close 25%               |
| Second objective    | Close another 25%       |
| Trend continuation  | Retain remaining 50%    |
| Structural reversal | Exit remaining exposure |

These percentages are illustrative, not recommended trading parameters.

The management engine must account for minimum deal sizes, available position sizes and broker restrictions.

**F. Position reduction**

When market conditions deteriorate, the system should be able to reduce exposure without necessarily closing the entire position.

**G. Early exit**

The system should close a position when the original trading thesis becomes invalid, even if the stop-loss has not been reached.

Possible reasons:

- Regime reversal.
- Momentum deterioration.
- Structural breakdown.
- Unexpected spread expansion.
- Abnormal volatility.
- News-related risk.
- Strategy invalidation.
- Portfolio-level risk restrictions.

**H. Time-based exit**

Intraday trading requires time awareness.

Airbase should account for:

- Trading-session boundaries.
- Instrument-specific market hours.
- Upcoming market closures.
- Overnight funding.
- Financing costs.
- Strategy-specific holding limits.

# **6. The professional trader decision model**

I would implement a decision framework that evaluates each open position on multiple independent dimensions.

| Dimension     | Question                                                   |
| ------------- | ---------------------------------------------------------- |
| Direction     | Is the market still moving in the intended direction?      |
| Structure     | Is the original market structure intact?                   |
| Momentum      | Is directional momentum strengthening or weakening?        |
| Volatility    | Has the risk profile materially changed?                   |
| Liquidity     | Can the position be exited efficiently?                    |
| Profitability | Is the expected remaining reward worth the remaining risk? |
| Time          | Is the trade taking too long to develop?                   |
| Portfolio     | Does this position create excessive aggregate exposure?    |
| Costs         | Are spreads and funding eroding the expected return?       |

The result should be a management recommendation:

- HOLD.
- MOVE_STOP.
- TRAIL_STOP.
- TAKE_PARTIAL_PROFIT.
- REDUCE_POSITION.
- CLOSE_POSITION.
- EMERGENCY_CLOSE.
- NO_ACTION.

Every recommendation should include:

1. Position identifier.
2. Current market conditions.
3. Relevant evidence.
4. Recommended action.
5. Risk impact.
6. Expected benefit.
7. Confidence.
8. Expiration time.
9. Applicable risk-policy version.

The final action must still pass risk validation and broker execution checks.

# **7. Broker integration architecture — Capital.com**

The initial broker integration should be designed as a first-class subsystem, not as a collection of HTTP requests embedded throughout the trading algorithms.

I would implement a dedicated **Broker Connectivity Layer (BCL)**.

Its first implementation would be the Capital.com adapter.

Official documentation: [Capital.com Public API documentation](https://open-api.capital.com/?utm_source=chatgpt.com).

## **7.1 Capital.com API capabilities**

The published API supports:

| Capability             | Integration |
| ---------------------- | ----------- |
| Authentication         | REST        |
| Account information    | REST        |
| Account configuration  | REST        |
| Market information     | REST        |
| Historical prices      | REST        |
| Real-time prices       | WebSocket   |
| Position creation      | REST        |
| Position modification  | REST        |
| Position closure       | REST        |
| Stop-loss management   | REST        |
| Take-profit management | REST        |
| Working orders         | REST        |
| Transaction history    | REST        |
| Market subscriptions   | WebSocket   |

The API provides separate live and demo environments.

The documented endpoints include:

- Live: `https://api-capital.backend-capital.com`
- Demo: `https://demo-api-capital.backend-capital.com`
- Streaming: `wss://api-streaming-capital.backend-capital.com/connect`

The documented authentication process uses an API key and account credentials, with session tokens returned for subsequent requests.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://open-api.capital.com\&sz=32)

Capital.com+1



## **7.2 Critical broker limitations**

The broker adapter must explicitly understand the API's operational restrictions.

The current published documentation identifies:

| Restriction                        | Documented value                            |
| ---------------------------------- | ------------------------------------------- |
| REST inactivity session            | 10 minutes                                  |
| REST request rate                  | 10 requests/second per endpoint per user    |
| Position creation                  | 1,000 requests/hour                         |
| Working-order creation             | 1,000 requests/hour                         |
| WebSocket instrument subscriptions | 40 per subscription category per connection |
| WebSocket inactivity               | 5 minutes                                   |
| WebSocket keepalive                | Ping within 5 minutes                       |
| Session creation                   | 20 requests/5 minutes per API key           |

These limits must be configurable and monitored, rather than hardcoded into trading strategies.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://open-api.capital.com\&sz=32)

Capital.com+1



**Engineering implication:** Airbase cannot indiscriminately update every stop-loss on every market tick.

It needs:

- Change detection.
- Stop modification thresholds.
- Request prioritization.
- Rate-limit budgeting.
- Request coalescing.
- Exponential backoff where appropriate.
- Broker-state reconciliation.
- Emergency request capacity.

A WebSocket disconnection must trigger subscription recovery and market-data validation.

## **7.3 Broker adapter interface**

I would define a standardized broker contract.

```python

from abc import ABC, abstractmethod
from decimal import Decimal
from typing import Protocol


class BrokerAdapter(ABC):

    @abstractmethod
    async def connect(self) -> None:
        pass

    @abstractmethod
    async def get_account(self):
        pass

    @abstractmethod
    async def get_positions(self):
        pass

    @abstractmethod
    async def get_market(self, instrument_id: str):
        pass

    @abstractmethod
    async def open_position(self, order):
        pass

    @abstractmethod
    async def modify_position(
        self,
        position_id: str,
        stop_loss: Decimal | None,
        take_profit: Decimal | None
    ):
        pass

    @abstractmethod
    async def close_position(
        self,
        position_id: str,
        quantity: Decimal | None = None
    ):
        pass

    @abstractmethod
    async def reconcile(self):
        pass

```

The Capital.com implementation would translate this standardized interface into its specific REST and WebSocket protocols.

Future adapters would implement the same domain contract without changing the trading strategies.

**VERIFY_AGAINST_BROKER_SPEC:** Exact order fields, precision, minimum deal sizes, position modification semantics, guaranteed-stop availability, trading-session rules, leverage, financing, account-specific permissions and market execution behavior must be verified against the current broker documentation and actual account configuration.

## **7.4 Normal mode versus hedging mode**

Airbase must understand the difference between the two trading modes.

| Behavior                      | Normal mode                                                      | Hedging mode                          |
| ----------------------------- | ---------------------------------------------------------------- | ------------------------------------- |
| Opposite-direction order      | May close/reduce existing exposure                               | Can open opposing exposure            |
| Long and short simultaneously | Not maintained as separate opposing positions in the normal case | Supported where broker rules permit   |
| Portfolio representation      | Net exposure                                                     | Gross and net exposure                |
| Funding                       | Depends on resulting position                                    | Both positions can incur funding      |
| Risk calculation              | Net and underlying position risk                                 | Both legs and their combined exposure |

I would implement a broker-independent `PositionModePolicy`.

The system must never assume that a SELL order always opens a short position. Its effect depends on the account's trading mode and existing position state.

## **7.5 Leverage configuration**

The asset-class leverage values in the specification should be represented as requested configuration ceilings, not universal trading permissions.

| Asset class    | User-specified maximum |
| -------------- | ---------------------- |
| Currencies     | 200:1                  |
| Indices        | 200:1                  |
| Commodities    | 200:1                  |
| Shares         | 20:1                   |
| Crypto         | 100:1                  |
| Bonds          | 200:1                  |
| Interest rates | 200:1                  |

Actual instrument leverage may be lower and depends on the applicable account, instrument and jurisdiction.

Airbase should calculate the effective leverage using:

\\[ L\_{\text{effective}} = \min( L\_{\text{user}}, L\_{\text{asset}}, L\_{\text{instrument}}, L\_{\text{broker}}, L\_{\text{regulatory}} ) \\]

The order should be rejected if its required margin exceeds available margin or any risk-policy limit.

**I would never use the maximum available leverage as the default position-sizing target.**

The risk engine should calculate exposure from the monetary risk budget and stop-loss distance, not from the maximum leverage offered by the broker.

# **8. AI architecture — ChatGPT and Gemini**

AI should be an integral part of Airbase, but it must be integrated as a controlled intelligence service.

I would implement an **AI Model Gateway (AMG)**.

It would provide one standardized interface to multiple AI providers.

## **8.1 AI provider architecture**

```mermaid

flowchart TB
    ORCH["Airbase AI Orchestrator"]
    GW["AI Model Gateway"]
    ROUTER["Model Selection and Routing"]
    POLICY["Prompt and Policy Manager"]
    VALID["Output Validation"]
    GPT["OpenAI Adapter"]
    GEM["Gemini Adapter"]
    CACHE["Analysis Cache"]
    LOG["AI Decision Ledger"]

    ORCH --> GW
    GW --> ROUTER
    ROUTER --> GPT
    ROUTER --> GEM
    GW --> POLICY
    GPT --> VALID
    GEM --> VALID
    VALID --> CACHE
    VALID --> LOG
    VALID --> ORCH

```

## **8.2 Appropriate responsibilities for AI**

| AI capability         | Application                             |
| --------------------- | --------------------------------------- |
| Market interpretation | Explain current market conditions       |
| News interpretation   | Evaluate relevant economic developments |
| Regime analysis       | Support classification                  |
| Strategy evaluation   | Compare eligible strategies             |
| Position analysis     | Assess deterioration or continuation    |
| Anomaly detection     | Explain unusual events                  |
| Risk explanation      | Explain why an action is blocked        |
| Performance analysis  | Identify strategy degradation           |
| Research              | Generate and evaluate new hypotheses    |

However, I would not delegate tick-by-tick price interpretation, stop-loss enforcement or emergency execution to an external LLM.

Those operations need deterministic, low-latency infrastructure.

## **8.3 Model routing**

The model gateway should select models according to task requirements.

For example:

| Task                          | Preferred execution        |
| ----------------------------- | -------------------------- |
| Tick processing               | Local deterministic engine |
| Indicator calculations        | Quantitative engine        |
| Fast regime classification    | Statistical/ML model       |
| Complex market interpretation | AI model                   |
| News analysis                 | AI model                   |
| Strategy research             | AI model                   |
| Critical risk enforcement     | Deterministic risk engine  |
| Order execution               | Broker adapter             |

The system should support model fallback, timeouts, cost limits, response validation and provider health checks.

## **8.4 AI output contract**

AI responses must use a versioned structured schema.

For example:

```json

{
  "decision_id": "decision-001",
  "instrument": "EURUSD",
  "position_id": "position-001",
  "action": "HOLD",
  "market_regime": "TRENDING",
  "confidence": 0.84,
  "evidence": [
    "Trend structure remains intact",
    "Momentum is positive",
    "Volatility remains within policy limits"
  ],
  "risk_assessment": {
    "thesis_valid": true,
    "recommended_stop_change": false,
    "portfolio_risk_increased": false
  },
  "expires_at": "2026-12-22T03:45:00Z"
}

```

This is illustrative. Production schemas must include stricter types, identifiers, versioning, timestamps, validation rules and explicit handling of missing data.

OpenAI provides Structured Outputs and function calling for this type of controlled integration. Gemini also supports structured outputs and function calling.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://developers.openai.com\&sz=32)

OpenAI API+2



### **My most important AI design decision**

AI should not directly possess unrestricted broker execution credentials.

Instead:

1. AI analyzes.
2. AI produces a structured recommendation.
3. Airbase validates the recommendation.
4. The strategy engine evaluates its applicability.
5. The risk engine authorizes or rejects it.
6. The order management system executes an approved action.
7. The broker confirms the actual result.
8. Airbase records the entire process.

This prevents an AI hallucination, prompt injection or malformed response from directly creating uncontrolled financial exposure.

# **9. Backtesting, simulation and quantitative research**

I would not permit an algorithm to trade real money simply because it performed well in a historical backtest.

Airbase needs a complete research-to-production pipeline.

## **9.1 Study of existing trading platforms**

Several mature platforms provide useful architectural references.

| Platform          | What Airbase should study                                                        |
| ----------------- | -------------------------------------------------------------------------------- |
| QuantConnect LEAN | Modular execution, portfolio models, brokerage adapters and research/live parity |
| NautilusTrader    | Event-driven architecture, deterministic simulation and execution modeling       |
| Backtrader        | Strategy development and historical analysis                                     |
| Freqtrade         | Strategy lifecycle, hyperparameter testing and trade management                  |
| Zipline           | Historical event-driven research                                                 |

These should be research references, not necessarily dependencies that Airbase must adopt.

Two particularly useful projects are:

- [QuantConnect LEAN — engine architecture](https://www.quantconnect.com/docs/v2/writing-algorithms/key-concepts/algorithm-engine?utm_source=chatgpt.com).
- [NautilusTrader — event-driven trading infrastructure](https://nautilustrader.io/?utm_source=chatgpt.com).

LEAN offers modular research, simulation and brokerage integration. NautilusTrader emphasizes deterministic event-driven processing and shared research/live execution semantics.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.quantconnect.com\&sz=32)

QuantConnect+2



## **9.2 Required backtesting capabilities**

Airbase must support:

- Historical tick data.
- Bid/ask prices.
- Historical spreads.
- Variable transaction costs.
- Commission.
- Slippage.
- Financing costs.
- Execution latency.
- Partial fills where applicable.
- Market closures.
- Instrument-specific trading conditions.
- Stop-loss and take-profit execution.
- Position modification.
- Partial closures.
- Multiple concurrent strategies.
- Portfolio-level margin simulation.

A backtest using only candle closing prices is not sufficient to validate an execution-sensitive intraday CFD strategy.

## **9.3 Statistical validation**

Every strategy must pass:

| Test                    | Purpose                               |
| ----------------------- | ------------------------------------- |
| In-sample testing       | Develop the strategy                  || Out-of-sample testing   | Test generalization                   |
| Walk-forward analysis   | Evaluate changing conditions          |
| Monte Carlo simulation  | Estimate outcome variability          |
| Parameter sensitivity   | Detect fragile parameters             |
| Transaction-cost stress | Test cost sensitivity                 |
| Slippage stress         | Test execution sensitivity            |
| Regime testing          | Evaluate different market conditions  |
| Drawdown analysis       | Evaluate capital risk                 |
| Paper trading           | Validate live data and order handling |

I would track at least:

\\[ ProfitFactor = \frac{GrossProfit}{GrossLoss} \\]

\\[ Expectancy = (P_w \times AvgWin) - (P_l \times AvgLoss) - Costs \\]

\\[ MaxDrawdown = \max_t \left( \frac{PeakEquity_t-Equity_t}{PeakEquity_t} \right) \\]

Other metrics should include:

- Sharpe ratio.
- Sortino ratio.
- Calmar ratio.
- Average holding time.
- Recovery factor.
- Risk-adjusted return.
- Exposure-adjusted performance.
- Maximum adverse excursion.
- Maximum favorable excursion.
- Trade frequency.
- Profit concentration.
- Consecutive losses.

The research platform should also monitor overfitting, survivorship bias, look-ahead bias and selection bias.

## **9.4 Strategy promotion lifecycle**

```mermaid

flowchart LR
    A["Research"] --> B["Historical Backtest"]
    B --> C["Statistical Validation"]
    C --> D["Walk-Forward Testing"]
    D --> E["Demo Trading"]
    E --> F["Shadow Execution"]
    F --> G["Limited Live Pilot"]
    G --> H["Controlled Production"]
    H --> I["Continuous Monitoring"]
    I --> J{"Performance Valid?"}
    J -->|Yes| H
    J -->|No| K["Suspend Strategy"]
    K --> A

```

A strategy should never automatically increase its capital allocation merely because it recently generated several winning trades.

Promotion and demotion should be controlled by explicit statistical and operational criteria.

# **10. Risk management — the capital protection system**

I would treat risk management as a separate bounded domain with authority over every trading operation.

The risk engine must remain operational even if the AI gateway, strategy engine or user interface fails.

## **10.1 Risk controls**

| Control                     | Purpose                                          |
| --------------------------- | ------------------------------------------------ |
| Maximum risk per trade      | Limit individual position exposure               |
| Maximum daily loss          | Stop trading after a defined loss                |
| Maximum portfolio drawdown  | Protect account equity                           |
| Maximum open positions      | Limit simultaneous exposure                      |
| Maximum correlated exposure | Prevent concentration                            |
| Maximum instrument exposure | Limit market-specific risk                       |
| Margin utilization ceiling  | Protect available margin                         |
| Spread ceiling              | Avoid poor execution conditions                  |
| Slippage ceiling            | Avoid unacceptable fills                         |
| Volatility ceiling          | Avoid unsuitable conditions                      |
| Session loss limit          | Control session-level deterioration              |
| Emergency kill switch       | Stop new activity and initiate approved recovery |

## **10.2 Position sizing**

For a simplified instrument where monetary loss per unit can be reliably calculated:

\\[ Q = \frac{R\_{\text{money}}} {D\_{\text{stop}}\times V\_{\text{price}}} \\]

Where:

- \\(Q\\): Position quantity.
- \\(R\_{\text{money}}\\): Permitted monetary risk.
- \\(D\_{\text{stop}}\\): Stop distance.
- \\(V\_{\text{price}}\\): Monetary value per unit of price movement.

Actual CFD calculations must account for contract size, account currency conversion, instrument-specific contract specifications, financing and execution costs.

The position size must also satisfy the margin and exposure constraints.

## **10.3 Portfolio-level risk**

A portfolio of individually acceptable positions may still have excessive overall risk.

For example, multiple positions in EURUSD, GBPUSD and an equity index may have substantial exposure to common macroeconomic factors.

Therefore, Airbase needs:

- Correlation analysis.
- Currency exposure aggregation.
- Sector exposure aggregation.
- Asset-class exposure aggregation.
- Gross exposure monitoring.
- Net exposure monitoring.
- Margin concentration monitoring.

The risk engine must evaluate the portfolio before authorizing each new position.

## **10.4 Emergency protection**

I would implement a dedicated emergency state machine.

Possible triggers:

- Broker connection lost.
- Position state uncertain.
- Account margin deteriorating.
- Unexpected exposure.
- Reconciliation failure.
- Excessive drawdown.
- Market-data feed becoming stale.
- Risk-engine failure.
- Execution anomaly.

The system should immediately block new entries when a critical safety condition is detected.

**Important distinction:** Stopping new entries and closing existing positions are different operations. Automatically liquidating everything during a network outage may be impossible or even dangerous. Airbase must distinguish between a locally detected failure, a broker-confirmed position state and an executable emergency instruction.

Every emergency operation needs an explicit policy and recovery procedure.

# **11. Recommended technology stack**

I would select technologies based on reliability, operational maturity, ecosystem support and suitability for financial workloads.

I would not select a technology simply because it is fashionable.

## **11.1 Backend**

| Component                      | Proposed technology  | Reason                                    |
| ------------------------------ | -------------------- | ----------------------------------------- |
| Core API                       | Python + FastAPI     | Strong quantitative ecosystem             |
| Trading orchestration          | Python               | Strategy and domain integration           |
| Performance-critical execution | Rust                 | Predictable performance and memory safety |
| Broker adapters                | Python initially     | Efficient API integration                 |
| Async communication            | asyncio              | Concurrent network operations             |
| Schema validation              | Pydantic             | Typed data contracts                      |
| Internal interfaces            | gRPC where justified | Strong service contracts                  |
| API documentation              | OpenAPI              | Contract visibility                       |

My recommendation is a Python-first platform with Rust introduced for demonstrably performance-critical components.

I would not introduce Rust throughout the application prematurely.

## **11.2 Frontend**

| Component                  | Proposed technology            |
| -------------------------- | ------------------------------ |
| Application framework      | Next.js                        |
| UI framework               | React                          |
| Language                   | TypeScript                     |
| Component architecture     | Reusable design system         |
| Styling                    | Tailwind CSS                   |
| Accessible components      | Radix UI                       |
| Charts                     | TradingView Lightweight Charts |
| Complex data visualization | Apache ECharts                 |
| Server state               | TanStack Query                 |
| Client state               | Zustand                        |
| Form validation            | Zod                            |
| Real-time updates          | WebSocket                      |

The interface should be responsive but desktop-first because position management, multiple instruments and portfolio monitoring require substantial screen space.

## **11.3 Data infrastructure**

| Component                | Proposed technology   | Responsibility                    |
| ------------------------ | --------------------- | --------------------------------- |
| Main relational database | PostgreSQL            | Accounts, orders, positions       |
| Time-series storage      | TimescaleDB           | Prices and market observations    |
| Cache                    | Redis                 | Short-lived state and caching     |
| Event streaming          | Redpanda or Kafka     | Trading event distribution        |
| Object storage           | S3-compatible storage | Historical datasets and reports   |
| Analytics                | Python + Polars       | Quantitative analysis             |
| Model tracking           | MLflow                | ML experiments and model versions |

I would begin with PostgreSQL, Redis and a durable event log.

Kafka or Redpanda should be introduced when actual throughput and service-isolation requirements justify the operational complexity.

## **11.4 Infrastructure and deployment**

Recommended components:

- Linux server environment.
- Docker.
- Docker Compose for development.
- Kubernetes only when deployment complexity justifies it.
- GitHub Actions for CI/CD.
- Prometheus for metrics.
- Grafana for operational dashboards.
- OpenTelemetry for distributed tracing.
- Centralized structured logging.
- Secrets management.
- Automated database backups.
- Infrastructure-as-code.

The initial production deployment should prioritize predictable operation and recoverability over unnecessary distributed infrastructure.

# **12. Frontend, UI and UX design**

I would design Airbase as a professional trading workstation.

It should not resemble a generic cryptocurrency dashboard or a consumer finance application.

The user interface must communicate financial risk, execution status and position health immediately.

## **12.1 Design philosophy**

The design should combine:

- Institutional trading-terminal density.
- Modern enterprise software clarity.
- Minimal visual distractions.
- High information density.
- Consistent color semantics.
- Immediate access to critical operations.
- Clear separation between account performance and open-position performance.

## **12.2 Color system**

My proposed initial design system:

| Purpose              | Color         | Hex       |
| -------------------- | ------------- | --------- |
| Main background      | Deep Navy     | `#0B1220` |
| Secondary background | Dark Slate    | `#111C2E` |
| Card background      | Slate         | `#18263A` |
| Primary accent       | Electric Blue | `#3B82F6` |
| Positive movement    | Emerald       | `#10B981` |
| Negative movement    | Red           | `#EF4444` |
| Warning              | Amber         | `#F59E0B` |
| Neutral              | Gray          | `#94A3B8` |
| Main text            | Off White     | `#F8FAFC` |
| Secondary text       | Muted Gray    | `#94A3B8` |

Color semantics must be consistent throughout the application.

For example:

- Green: positive financial outcome or healthy status.
- Red: negative financial outcome or critical status.
- Amber: warning or elevated risk.
- Blue: interactive elements and system information.
- Gray: inactive or neutral.

I would also provide a light theme, accessible contrast and redundant visual indicators. A position must not be identifiable as profitable or losing solely by color.

## **12.3 Main application layout**

```plaintext

+------------------------------------------------------------------+
| AIRBASE TRADER PRO     Account: LIVE     Equity     Margin     System     |
+---------------+--------------------------------------------------+
|               |                                                  |
| OVERVIEW      |              EXECUTIVE DASHBOARD                  |
|               |                                                  |
| DASHBOARD     |  Balance       Equity        Available Margin    |
| MARKETS       |  Open P/L      Daily P/L     Portfolio Risk       |
| STRATEGIES    |                                                  |
| AI CENTER     |--------------------------------------------------|
| OPEN TRADES   |                                                  |
| ORDERS        |             LIVE MARKET CHART                    |
| PORTFOLIO     |                                                  |
| RISK CENTER   |                                                  |
| ANALYTICS     |--------------------------------------------------|
| BACKTESTING   |              OPEN POSITIONS                      |
| AUTOMATION    |                                                  |
| BROKERS       | Instrument | Direction | P/L | Stop | Status      |
| AI PROVIDERS  |                                                  |
| AUDIT LOG     |--------------------------------------------------|
| SETTINGS      |           ENGINE HEALTH AND ALERTS               |
|               |                                                  |
+---------------+--------------------------------------------------+

```

## **12.4 Core screens**

I would create the following primary screens.

**1. Executive Dashboard**

Displays:

- Account balance.
- Account equity.
- Available margin.
- Used margin.
- Unrealized P/L.
- Realized P/L.
- Daily performance.
- Drawdown.
- Total exposure.
- Active positions.
- Engine health.
- Broker connectivity.

**2. Markets**

Displays:

- Instrument catalog.
- Asset categories.
- Live bid and ask.
- Spread.
- Daily change.
- Volatility.
- Market status.
- Watchlists.
- Instrument specifications.

**3. Trading Workstation**

Displays:

- Advanced chart.
- Selected instrument.
- Strategy analysis.
- Entry and exit levels.
- Position sizing.
- Risk calculations.
- Market regime.
- Current spread.
- Trade execution controls.

**4. Open Positions**

This is one of the most important screens.

Each position should display:

- Instrument.
- Direction.
- Entry price.
- Current price.
- Position size.
- Unrealized P/L.
- P/L in R-multiples.
- Initial risk.
- Remaining risk.
- Stop-loss.
- Take-profit.
- Current market regime.
- Management strategy.
- Last management action.
- Position health.

**5. AI Intelligence Center**

Displays:

- Active AI provider.
- Model health.
- Current market interpretation.
- Strategy recommendations.
- Position-management assessments.
- Confidence and supporting evidence.
- AI response history.
- Token consumption and API costs.
- Failed or rejected AI responses.

**6. Risk Center**

Displays:

- Daily loss utilization.
- Portfolio drawdown.
- Margin utilization.
- Correlated exposure.
- Instrument concentration.
- Risk-limit breaches.
- Emergency system state.

**7. Strategy Laboratory**

Displays:

- Strategy registry.
- Historical performance.
- Backtesting.
- Walk-forward analysis.
- Parameter optimization.
- Out-of-sample results.
- Strategy deployment status.

**8. Audit and Activity Center**

Displays:

- Orders.
- Broker responses.
- Execution events.
- Position changes.
- AI recommendations.
- Risk rejections.
- System alerts.
- Configuration changes.

## **12.5 UX principles**

I would enforce the following interaction rules:

1. Critical account information must be visible without navigating through multiple screens.
2. The user must always know whether the account is LIVE or DEMO.
3. Every active position must have an identifiable management state.
4. Every automated action must be traceable.
5. Manual overrides must be immediately available.
6. Destructive operations require explicit confirmation.
7. Risk-limit violations must be unmistakable.
8. Stale market data must be visibly identified.
9. A disconnected broker must never appear healthy.
10. Automated trading must have an obvious master control.

### **Automation control**

I would implement four operating states:

| State     | Behavior                                            |
| --------- | --------------------------------------------------- |
| OFF       | No automated entries or modifications               |
| MONITOR   | Analyze and monitor, without automated execution    |
| MANAGE    | Manage existing positions, without opening new ones |
| FULL AUTO | Execute approved strategies and manage positions    |

This distinction is essential.

A user may want Airbase to stop opening new trades while continuing to protect existing positions.

The master automation control must therefore not be a simplistic ON/OFF switch.

# **13. Cookies, sessions and browser security**

Cookies must be part of the formal security architecture, not an afterthought.

Airbase will handle sensitive account information, broker connectivity and financial operations. Session security is particularly important.

## **13.1 Cookie architecture**

I would separate browser session management from broker authentication.

**The browser must never receive Capital.com API credentials or unrestricted broker session tokens.**

The backend should own broker authentication and maintain the broker session securely.

The browser should receive only an application session identifier.

Recommended cookie:

```http

Set-Cookie: __Host-AirbaseSession=<opaque-random-session-id>;
Secure;
HttpOnly;
SameSite=Strict;
Path=/

```

Recommended properties:

| Property   | Configuration     | Purpose                          |
| ---------- | ----------------- | -------------------------------- |
| Secure     | Enabled           | HTTPS only                       |
| HttpOnly   | Enabled           | Prevent JavaScript access        |
| SameSite   | Strict            | Restrict cross-site transmission |
| Path       | `/`               | Application-wide session         |
| Domain     | Not specified     | Host-only cookie                 |
| Expiration | Server-controlled | Session lifecycle                |

The `__Host-` prefix provides additional browser-enforced restrictions.

These practices follow OWASP session-management guidance.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://cheatsheetseries.owasp.org\&sz=32)

OWASP Cheat Sheet Series+1



## **13.2 Cookie categories**

I would define a formal cookie registry.

| Cookie                  | Purpose                           | Type                             |
| ----------------------- | --------------------------------- | -------------------------------- |
| `__Host-AirbaseSession` | Authentication session            | Essential                        |
| `AirbaseCSRF`           | CSRF protection, where applicable | Essential                        |
| `AirbaseTheme`          | User theme preference             | Preference                       |
| `AirbaseLocale`         | Language preference               | Preference                       |
| `AirbaseConsent`        | Consent preferences               | Essential for consent management |

Not every preference needs to be stored in a cookie. Some can be stored in the user's application profile.

The platform should not introduce advertising or analytics cookies without a legitimate need and appropriate consent.

## **13.3 Authentication and authorization**

Recommended security controls:

- MFA.
- Strong password hashing.
- Secure password reset.
- Session rotation.
- Session revocation.
- Device/session management.
- Login anomaly detection.
- Role-based access control.
- Optional reauthentication for critical operations.
- Audit trails for privileged actions.

## **13.4 Broker credential vault**

Broker credentials should be stored in an encrypted server-side secrets vault.

Never store them in:

- Browser local storage.
- Browser session storage.
- Frontend environment variables.
- Client-side JavaScript bundles.
- Application logs.
- Analytics events.

Encryption keys should be separated from encrypted data, with access controlled through a dedicated secrets-management system.

## **13.5 CSRF, XSS and API security**

Additional mandatory controls:

- CSRF tokens for state-changing browser requests.
- Strict Content Security Policy.
- Input validation.
- Output encoding.
- CORS allowlisting.
- Rate limiting.
- API authentication.
- Authorization checks on every sensitive endpoint.
- Dependency vulnerability scanning.
- Security event monitoring.
- TLS throughout the application.
- HSTS.
- Secure error handling.

**Critical:** SameSite cookies are defense in depth, not a substitute for CSRF protection.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://cheatsheetseries.owasp.org\&sz=32)

OWASP Cheat Sheet Series+1



# **14. Order management and execution reliability**

This domain deserves special attention because a trading system can make the correct decision and still lose money through incorrect execution.

I would develop a dedicated **Order Management System (OMS)** and **Execution Management System (EMS)**.

## **14.1 Order state machine**

Every order must have a persistent state.

```mermaid

stateDiagram-v2
    [*] --> CREATED
    CREATED --> VALIDATING
    VALIDATING --> REJECTED
    VALIDATING --> SUBMITTING
    SUBMITTING --> ACKNOWLEDGED
    SUBMITTING --> UNKNOWN
    ACKNOWLEDGED --> PARTIALLY_FILLED
    ACKNOWLEDGED --> FILLED
    ACKNOWLEDGED --> CANCEL_PENDING
    PARTIALLY_FILLED --> FILLED
    PARTIALLY_FILLED --> CANCEL_PENDING
    CANCEL_PENDING --> CANCELLED
    CANCEL_PENDING --> FILLED
    UNKNOWN --> RECONCILING
    RECONCILING --> FILLED
    RECONCILING --> ACKNOWLEDGED
    RECONCILING --> REJECTED
    FILLED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]

```

The `UNKNOWN` state is especially important.

Suppose Airbase submits an order, but the network connection fails before it receives the broker response.

Airbase must not assume the order failed and blindly submit it again.

It must first reconcile the broker's actual order and position state.

## **14.2 Idempotency**

Every internal trading command should have a unique identifier.

For example:

```plaintext
command_id
strategy_id
decision_id
account_id
instrument_id
order_intent_id
created_at
```

Airbase should use an internal idempotency ledger and broker reconciliation.

Do not assume the broker supports arbitrary client-supplied idempotency keys unless confirmed by its API specification.

## **14.3 Event-driven execution**

I would use events such as:

```plaintext
MarketPriceUpdated
MarketDataStale
MarketRegimeChanged
StrategySignalGenerated
TradeApproved
TradeRejected
OrderSubmitted
OrderAcknowledged
OrderPartiallyFilled
OrderFilled
PositionOpened
PositionModified
PositionReduced
PositionClosed
RiskLimitBreached
BrokerDisconnected
BrokerReconnected
ReconciliationCompleted
EmergencyProtectionActivated
```

Every event should have:

- Unique event ID.
- Event type.
- Aggregate ID.
- Timestamp.
- Source.
- Schema version.
- Correlation ID.
- Causation ID.
- Payload.

This makes the trading lifecycle traceable and recoverable.

## **14.4 Broker reconciliation**

Airbase must continuously compare its internal state against the broker's authoritative state.

It should reconcile:

- Account balances.
- Equity.
- Open positions.
- Working orders.
- Filled orders.
- Stop-loss values.
- Take-profit values.
- Position quantities.
- Account trading mode.

The broker is the source of truth for actual execution and account positions.

The internal database is the source of truth for Airbase's decisions, intentions and historical reasoning.

These two sources must never be confused.

# **15. Position intelligence: how Airbase should think**

I would create a separate decision model for managing existing positions.

The following is an example of the decision hierarchy.

```mermaid

flowchart TD
    A["Receive Position Update"] --> B["Validate Market Data"]
    B --> C{"Data Reliable?"}
    C -->|No| D["Block New Actions / Reconcile"]
    C -->|Yes| E["Evaluate Risk Limits"]
    E --> F{"Critical Risk Breach?"}
    F -->|Yes| G["Emergency Risk Policy"]
    F -->|No| H["Evaluate Original Thesis"]
    H --> I{"Thesis Invalid?"}
    I -->|Yes| J["Evaluate Exit"]
    I -->|No| K["Evaluate Momentum and Structure"]
    K --> L["Evaluate Profit and Remaining Risk"]
    L --> M["Evaluate Volatility and Liquidity"]
    M --> N["Generate Management Decision"]
    N --> O["Validate Action"]
    O --> P["Execute Through OMS"]
    P --> Q["Verify Broker State"]
    Q --> R["Record Decision and Outcome"]

```

The key design principle is that risk assessment precedes ordinary position optimization.

For example, if a position has reached a profit target but the account is simultaneously approaching a portfolio drawdown threshold, the system must consider the portfolio-level condition before making a decision.

## **15.1 Position health score**

I would also introduce a position-health assessment.

A position-health score could combine:

- Thesis integrity.
- Trend alignment.
- Momentum.
- Volatility.
- Liquidity.
- Remaining reward-to-risk.
- Portfolio risk.

An illustrative model:

\\[ H = w_1T + w_2M + w_3S + w_4L - w_5R \\]

Where:

- \\(T\\): Trend alignment.
- \\(M\\): Momentum quality.
- \\(S\\): Structural integrity.
- \\(L\\): Liquidity quality.
- \\(R\\): Risk deterioration.
- \\(w_i\\): Validated model weights.

The score must not replace hard risk limits or be mistaken for a probability of profit.

It is an additional decision-support metric.

# **16. Market data infrastructure**

A sophisticated trading engine is only as reliable as its data.

I would create a centralized market data service.

## **16.1 Market data processing pipeline**

```mermaid

flowchart LR
    A["Capital.com WebSocket"] --> B["Market Data Ingestion"]
    B --> C["Timestamp Validation"]
    C --> D["Normalization"]
    D --> E["Data Quality Engine"]
    E --> F["Price Cache"]
    E --> G["Time-Series Storage"]
    F --> H["Trading Engines"]
    G --> I["Research and Backtesting"]
    E --> J["Data Quality Alerts"]

```

## **16.2 Market data requirements**

Every market observation should include:

- Instrument identifier.
- Bid.
- Ask.
- Spread.
- Broker timestamp.
- Local receive timestamp.
- Sequence information if available.
- Source.
- Data-quality status.

The system must distinguish:

1. Last known price.
2. Current valid price.
3. Stale price.
4. Missing price.
5. Invalid price.

A stale price must never silently be treated as a valid executable market price.

## **16.3 Multi-timeframe analysis**

I would support multiple timeframes:

- Tick.
- 1 second where data permits.
- 1 minute.
- 5 minutes.
- 15 minutes.
- 30 minutes.
- 1 hour.
- 4 hours.
- Daily.

A strategy may use higher timeframes for directional context and lower timeframes for execution.

The system must ensure that higher-timeframe calculations use only information available at the relevant decision time.

# **17. Monitoring, logging and operational intelligence**

Airbase should have an operational monitoring subsystem separate from its trading analytics.

The user must know whether the trading system is healthy before evaluating whether its strategies are profitable.

## **17.1 System health indicators**

| Component       | Monitoring                           |
| --------------- | ------------------------------------ |
| Broker API      | Availability and response latency    |
| WebSocket       | Connection and heartbeat             |
| Market data     | Freshness and completeness           |
| AI gateway      | Availability and response latency    |
| Strategy engine | Processing health                    |
| Risk engine     | Validation latency and availability  |
| OMS             | Pending orders and unresolved states |
| Position engine | Last management cycle                |
| Database        | Availability and replication         |
| Event bus       | Lag and delivery failures            |
| Frontend        | API and WebSocket health             |

## **17.2 Alerts**

Airbase should support alerts for:

- Broker disconnection.
- Market data interruption.
- Unconfirmed orders.
- Unexpected positions.
- Stop-loss modification failure.
- Margin deterioration.
- Daily loss threshold.
- AI provider failure.
- Risk engine failure.
- Excessive latency.
- Strategy suspension.
- Emergency protection.

A particularly important metric is **position supervision latency**:

\\[ T\_{\text{supervision}} = T\_{\text{decision}} - T\_{\text{market event}} \\]

The system should measure how long it takes to evaluate a relevant market event and determine whether action is required.

This should be monitored separately from order execution latency.

# **18. Security, reliability and failure engineering**

I would approach Airbase as a safety-critical financial application.

Not because every trading operation is safety-critical in the formal industrial sense, but because software defects can directly produce financial losses.

## **18.1 Failure-mode analysis**

| Failure                   | Potential consequence                         | Required response                              |
| ------------------------- | --------------------------------------------- | ---------------------------------------------- |
| Broker API outage         | Orders cannot be submitted                    | Block new entries; reconcile on recovery       |
| WebSocket disconnection   | Missing prices                                | Mark feed stale                                |
| AI timeout                | Analysis unavailable                          | Continue deterministic safety operations       |
| AI hallucination          | Incorrect recommendation                      | Reject through validation and policy           |
| Duplicate command         | Duplicate exposure                            | Idempotency and reconciliation                 |
| Database outage           | State persistence failure                     | Stop unsafe new operations                     |
| Risk engine failure       | Uncontrolled exposure                         | Fail closed                                    |
| Process restart           | Lost in-memory state                          | Recover from durable state and broker          |
| Incorrect clock           | Invalid event ordering                        | Clock synchronization and timestamp validation |
| Partial execution         | Position differs from intended size           | Reconcile actual fills                         |
| Stop modification failure | Unprotected or incorrectly protected position | Alert and apply predefined recovery policy     |

## **18.2 Recovery architecture**

Airbase must support:

- Automatic process recovery.
- Persistent trading state.- Event replay.
- Broker reconciliation.
- Database backups.
- Tested disaster recovery.
- Configuration versioning.
- Strategy versioning.
- Controlled deployment.
- Rollback.

A system restart must not cause Airbase to forget that it owns an open position.

## **18.3 Operational modes**

I would distinguish between:

- Normal operation.
- Degraded operation.
- Read-only operation.
- Trading suspended.
- Emergency protection.
- Recovery and reconciliation.

The system must never display a healthy operational status simply because its application server is responding.

Trading health depends on the complete execution chain.

# **19. Capital.com account configuration and asset catalog**

The asset catalog should be independent of the broker implementation.

Each instrument should be normalized into an internal representation.

Example:

```json

{
  "instrument_id": "EURUSD",
  "broker_id": "capital_com",
  "broker_instrument_id": "BROKER_EPIC",
  "asset_class": "CURRENCIES",
  "quote_currency": "USD",
  "base_currency": "EUR",
  "trading_enabled": true,
  "market_status": "OPEN",
  "minimum_size": null,
  "maximum_size": null,
  "size_increment": null,
  "contract_multiplier": null,
  "price_precision": null,
  "effective_leverage": null,
  "trading_session": null
}

```

The null values are deliberate: actual instrument specifications must come from the broker.

The catalog should contain:

| Asset class    | Required functionality                 |
| -------------- | -------------------------------------- |
| Currencies     | Currency pairs and conversion          |
| Indices        | Index-specific contract rules          |
| Commodities    | Commodity specifications               |
| Shares         | Equity CFD specifications              |
| Crypto         | Cryptocurrency CFD specifications      |
| Bonds          | Bond-related instrument specifications |
| Interest rates | Rate-related instrument specifications |

Airbase should not assume that all assets share identical:

- Contract multipliers.
- Tick sizes.
- Minimum quantities.
- Trading hours.
- Stop distances.
- Financing rules.
- Leverage.
- Margin calculations.

These must be properties of the instrument, not hardcoded assumptions in the strategy engine.

# **20. Database design**

I would use a domain-oriented relational model.

The following are the principal entities.

| Entity              | Purpose                            |
| ------------------- | ---------------------------------- |
| Users               | Application users                  |
| Sessions            | Authenticated sessions             |
| BrokerAccounts      | Connected trading accounts         |
| BrokerCredentials   | Encrypted credential references    |
| Instruments         | Normalized asset catalog           |
| MarketObservations  | Market data                        |
| Strategies          | Strategy definitions               |
| StrategyVersions    | Version history                    |
| StrategyDeployments | Active deployment configuration    |
| Signals             | Generated opportunities            |
| TradeDecisions      | Approved/rejected decisions        |
| Orders              | Order lifecycle                    |
| Executions          | Actual fills                       |
| Positions           | Current and historical positions   |
| PositionActions     | Position management history        |
| RiskPolicies        | Risk configuration                 |
| RiskEvents          | Risk decisions and breaches        |
| AIProviders         | AI provider configurations         |
| AIRequests          | AI request metadata                |
| AIResponses         | Validated AI outputs               |
| PortfolioSnapshots  | Historical portfolio state         |
| SystemEvents        | Operational events                 |
| AuditEvents         | Security and trading audit records |

## **20.1 Important database design principle**

I would not treat the current position table as the complete trading history.

Positions change continuously.

Airbase needs to preserve the complete lifecycle of each position through immutable or append-only event records.

For example:

```plaintext
POSITION_OPENED
STOP_LOSS_SET
STOP_LOSS_MODIFIED
PARTIAL_PROFIT_REALIZED
POSITION_REDUCED
MARKET_REGIME_CHANGED
POSITION_HEALTH_CHANGED
EXIT_RECOMMENDED
EXIT_EXECUTED
POSITION_CLOSED
```

This will allow the system to reconstruct exactly what happened, why it happened and which component initiated the action.

# **21. Product requirements and functional modules**

I would organize the entire product into the following modules.

| Module                        | Priority | Release |
| ----------------------------- | -------- | ------- |
| Identity and security         | Critical | V1      |
| Broker connectivity           | Critical | V1      |
| Account management            | Critical | V1      |
| Instrument catalog            | Critical | V1      |
| Market data                   | Critical | V1      |
| Risk management               | Critical | V1      |
| OMS/EMS                       | Critical | V1      |
| Position management           | Critical | V1      |
| Trading orchestration         | Critical | V1      |
| Strategy engine               | Critical | V1      |
| Backtesting                   | High     | V1      |
| AI Model Gateway              | High     | V1      |
| ChatGPT integration           | High     | V1      |
| Gemini integration            | High     | V1      |
| Dashboard                     | High     | V1      |
| Analytics                     | High     | V1      |
| Audit system                  | Critical | V1      |
| Advanced ML models            | High     | V2      |
| Multi-broker support          | High     | V2      |
| Portfolio optimization        | High     | V2      |
| Distributed execution         | Medium   | V2      |
| Advanced strategy marketplace | Medium   | Future  |

The first release should be complete in terms of the trading lifecycle, even if the number of strategies is initially limited.

I would much rather deploy three thoroughly validated strategies with reliable position management than fifty unvalidated strategies.

# **22. Development roadmap**

I would build Airbase in carefully controlled engineering phases.

The phases are designed to produce working infrastructure progressively, rather than spending months developing a visually impressive interface before the trading engine is reliable.

## **Phase 1 — Research and architectural foundation**

**Objective:** Establish the complete technical specification.

Deliverables:

- System requirements specification.
- Domain-driven design.
- Architecture decision records (ADRs).
- Trading domain model.
- Broker API specification.
- AI integration specification.
- Security architecture.
- Database architecture.
- Risk policy specification.
- UI/UX design system.
- Failure-mode analysis.
- Testing strategy.

Exit condition: Every critical trading operation has a documented contract, risk policy and failure response.

## **Phase 2 — Core infrastructure**

**Objective:** Build the Airbase operating foundation.

Implement:

- Backend project.
- Frontend project.
- PostgreSQL.
- Redis.
- Event infrastructure.
- Authentication.
- Authorization.
- Session management.
- Secrets management.
- Audit infrastructure.
- Monitoring.
- Deployment pipeline.

Exit condition: The platform runs reliably without requiring live trading functionality.

## **Phase 3 — Capital.com integration**

**Objective:** Establish reliable broker connectivity.

Implement:

- Authentication.
- Session lifecycle.
- Account discovery.
- Instrument discovery.
- Historical data retrieval.
- WebSocket market data.
- Position retrieval.
- Order submission.
- Order modification.
- Position modification.
- Position closure.
- Account reconciliation.

Exit condition: Airbase can accurately reproduce broker account state and execute controlled demo operations.

## **Phase 4 — Trading engine**

**Objective:** Build the quantitative infrastructure.

Implement:

- Indicator engine.
- Market regime classifier.
- Volatility engine.
- Trend engine.
- Momentum engine.
- Breakout engine.
- Mean-reversion engine.
- Strategy selection.
- Entry optimization.
- Position sizing.
- Portfolio risk.

Exit condition: Strategies can be developed, tested and evaluated without touching live capital.

## **Phase 5 — Autonomous position management**

**Objective:** Build the defining Airbase capability.

Implement:

- Position supervision.
- Initial protection.
- Dynamic stop-loss.
- Break-even management.
- Trailing stop.
- Partial profit.
- Position reduction.
- Early exit.
- Time-based exit.
- Thesis invalidation.
- Broker-side protection verification.
- Position recovery after restart.

Exit condition: Airbase can manage demo positions throughout their lifecycle without requiring a new entry signal.

## **Phase 6 — AI intelligence**

**Objective:** Introduce controlled AI-assisted analysis.

Implement:

- OpenAI adapter.
- Gemini adapter.
- Model gateway.
- Prompt management.
- Structured output contracts.
- Model routing.
- AI decision validation.
- AI cost management.
- Model performance monitoring.
- AI decision audit.

Exit condition: Both providers can independently produce validated recommendations without possessing unrestricted execution authority.

## **Phase 7 — Research and validation**

**Objective:** Establish evidence that the trading strategies have a genuine statistical edge.

Implement:

- Historical backtesting.
- Walk-forward validation.
- Monte Carlo analysis.
- Slippage simulation.
- Spread simulation.
- Financing simulation.
- Execution simulation.
- Demo trading.
- Shadow trading.
- Strategy promotion policies.

Exit condition: Each strategy meets predefined statistical and operational acceptance criteria.

## **Phase 8 — Controlled live deployment**

**Objective:** Introduce real-money trading with strict safeguards.

Deployment requirements:

- Explicit LIVE account selection.
- Verified broker permissions.
- Strict capital limits.
- Conservative initial exposure.
- Independent risk engine.
- Broker-side stop verification.
- Reconciliation.
- Emergency controls.
- Full execution audit.
- Operational monitoring.

Live deployment should be an explicit authorization, not an automatic consequence of successful demo trading.

# **23. Architecture Decision Records**

These are my initial proposed architectural decisions.

| ADR     | Decision                                 | Rationale                            |
| ------- | ---------------------------------------- | ------------------------------------ |
| ADR-001 | Modular domain-driven architecture       | Maintainability and clear boundaries |
| ADR-002 | Python-first backend                     | Quantitative ecosystem               |
| ADR-003 | Rust for performance-critical components | Reliability and performance          |
| ADR-004 | Next.js + React + TypeScript             | Professional web interface           |
| ADR-005 | PostgreSQL as primary database           | Transactional integrity              |
| ADR-006 | Redis for ephemeral state                | Fast access                          |
| ADR-007 | Event-driven trading lifecycle           | Traceability and recovery            |
| ADR-008 | Dedicated broker adapter                 | Multi-broker readiness               |
| ADR-009 | Central AI Model Gateway                 | Provider independence                |
| ADR-010 | Independent risk engine                  | Capital protection                   |
| ADR-011 | Dedicated position manager               | Autonomous trade supervision         |
| ADR-012 | Broker reconciliation                    | Execution consistency                |
| ADR-013 | Server-side broker credentials           | Security                             |
| ADR-014 | HTTP-only session cookies                | Browser security                     |
| ADR-015 | Shared research/live strategy semantics  | Reduce simulation/live discrepancies |

These are proposed decisions, not claims that the implementation already exists.

# **24. Critical engineering questions that must be resolved**

Before implementation, I would formally resolve several matters.

| Question                                                   | My initial position                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| Can AI execute trades directly?                            | No                                                               |
| Can the risk engine reject AI recommendations?             | Always                                                           |
| Can Airbase trade without AI availability?                 | Yes, if the deterministic strategy and risk configuration permit |
| Can position management operate without new-entry signals? | Yes                                                              |
| Can Airbase operate if the frontend disconnects?           | Yes                                                              |
| Can it recover after a server restart?                     | Mandatory                                                        |
| Is broker state authoritative for execution?               | Yes                                                              |
| Can strategies be independently enabled or suspended?      | Yes                                                              |
| Can a strategy modify global risk limits?                  | No                                                               |
| Can live and demo accounts be distinguished?               | Always                                                           |
| Can multiple AI providers disagree?                        | Yes; disagreement must be handled explicitly                     |
| Can an AI response override a stop-loss?                   | No                                                               |
| Can the system increase risk automatically after losses?   | No                                                               |

## **24.1 The most important unresolved issue: trading frequency**

Airbase is intended for high-speed intraday trading, but we must distinguish between:

- High-frequency trading in the institutional microsecond/nanosecond sense.
- Low-latency automated intraday trading.
- Event-driven short-term trading.
- AI-assisted discretionary-style position management.

Capital.com's documented REST/WebSocket interface should not automatically be assumed suitable for institutional high-frequency execution.

I would initially design Airbase for event-driven intraday trading with carefully measured latency and broker API constraints.

That is a much more defensible engineering objective.

# **25. Proposed initial system configuration**

This is how I would represent the initial Airbase configuration.

```yaml

airbase:
  name: Airbase Trader Pro
  architecture: modular_event_driven
  environment: development

  trading:
    broker: capital_com
    initial_account_mode: demo
    execution_mode: intraday
    position_management: autonomous

    trading_modes:
      normal: supported
      hedging: supported

    asset_classes:
      - currencies
      - indices
      - commodities
      - shares
      - crypto
      - bonds
      - interest_rates

    risk:
      independent_risk_engine: true
      mandatory_stop_validation: true
      portfolio_risk_validation: true
      emergency_protection: true
      automatic_risk_escalation: false

  intelligence:
    market_regime_engine: enabled
    strategy_engine: enabled
    position_management_engine: enabled

  ai:
    gateway: enabled
    providers:
      - openai
      - gemini
    direct_broker_execution: false
    structured_outputs: required

  infrastructure:
    backend: python_fastapi
    performance_services: rust
    frontend: nextjs_react_typescript
    database: postgresql
    cache: redis
    event_architecture: enabled

  security:
    server_side_broker_credentials: true
    encrypted_secrets: true
    secure_sessions: true
    csrf_protection: true
    audit_logging: true

  operations:
    broker_reconciliation: mandatory
    market_data_health: mandatory
    position_recovery: mandatory
    monitoring: enabled

```

# **26. What would make Airbase genuinely different?**

I would focus on six capabilities.

**1. Autonomous position intelligence**

Airbase should understand the changing condition of an existing position, not simply wait for a predetermined stop-loss.

**2. Strategy intelligence**

It should understand which strategies are appropriate for which market conditions and when a strategy should be suspended.

**3. Portfolio awareness**

Every position must be evaluated in the context of the complete account rather than independently.

**4. Execution intelligence**

It should understand spreads, slippage, latency, margin and broker constraints.

**5. AI-assisted reasoning**

It should use multiple AI providers to improve interpretation, research and decision support without making its core safety infrastructure dependent on external models.

**6. Continuous quantitative validation**

It should continually evaluate whether strategies remain statistically effective and whether their actual execution performance matches their research assumptions.

The most important distinction is that Airbase must measure its real trading edge after execution costs, not merely its signal accuracy.

# **27. Research references and technical documentation**

These are the initial reference materials I would place in the Airbase engineering knowledge base.

| Reference                                                                                                                                                                                                                | Research purpose                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| [Capital.com Public API](https://open-api.capital.com/?utm_source=chatgpt.com)                                                                                                                                           | Broker integration               |
| [QuantConnect LEAN](https://www.quantconnect.com/docs/v2/writing-algorithms/key-concepts/algorithm-engine?utm_source=chatgpt.com)                                                                                        | Algorithmic trading architecture |
| [NautilusTrader](https://nautilustrader.io/?utm_source=chatgpt.com)                                                                                                                                                      | Event-driven execution           |
| [LEAN getting started](https://www.quantconnect.com/docs/v2/lean-engine/getting-started?utm_source=chatgpt.com)                                                                                                          | Modular engine implementation    |
| [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?utm_source=chatgpt.com)                                                                                                     | AI integration                   |
| [OpenAI Function Calling](https://developers.openai.com/api/docs/guides/function-calling?site_locale=en\&utm_source=chatgpt.com)                                                                                         | Controlled AI tools              |
| [Gemini Structured Output](https://docs.cloud.google.com/gemini/platform/models/capabilities/control-generated-output?hl=en\&utm_source=chatgpt.com)                                                                     | Gemini integration               |
| [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet?utm_source=chatgpt.com)                                                                                         | Cookie and session security      |
| [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html?source=post_page-----72bc5b4151c0--------------------------------\&utm_source=chatgpt.com) | Browser security                 |

These are starting references, not a substitute for the deeper technical investigation and implementation testing required before deployment.

# **28. My final architectural recommendation**

I would build Airbase around one central concept:

## **The Autonomous Trading Management Core**

This core coordinates five independent capabilities:

1. **Market Intelligence:** Understands the market.
2. **Strategy Intelligence:** Determines what opportunities are worth pursuing.
3. **Execution Intelligence:** Controls how orders are executed.
4. **Position Intelligence:** Determines how open positions should be managed.
5. **Capital Intelligence:** Controls risk across the entire portfolio.

The AI gateway supports these capabilities, but deterministic trading and risk infrastructure retains control over actual execution.

The most important engineering investment should be in the combination of the position manager, execution infrastructure, risk engine and realistic quantitative validation.

A system that can identify a profitable opportunity but cannot reliably manage the resulting position is incomplete.

A system that can manage positions but cannot prove that its underlying strategy has positive net expectancy is also incomplete.

Airbase needs both.

## **29. Proposed project documentation structure**

I would establish the following documentation hierarchy as the permanent engineering knowledge base:

```plaintext

AIRBASE-OS/
|
+-- 00-PROJECT-FOUNDATION/
|   +-- Vision-and-Mission.md
|   +-- Product-Requirements.md
|   +-- System-Requirements.md
|   +-- Engineering-Principles.md
|
+-- 01-ARCHITECTURE/
|   +-- System-Architecture.md
|   +-- Domain-Driven-Design.md
|   +-- Event-Architecture.md
|   +-- Architecture-Decision-Records/
|
+-- 02-TRADING-ENGINE/
|   +-- Market-Intelligence.md
|   +-- Market-Regime-Detection.md
|   +-- Strategy-Engine.md
|   +-- Entry-Optimization.md
|   +-- Position-Management.md
|   +-- Exit-Optimization.md
|
+-- 03-RISK-ENGINE/
|   +-- Risk-Policies.md
|   +-- Position-Sizing.md
|   +-- Portfolio-Risk.md
|   +-- Emergency-Protection.md
|
+-- 04-BROKER-INTEGRATION/
|   +-- Broker-Abstraction.md
|   +-- Capital-Com-API.md
|   +-- Authentication.md
|   +-- Order-Execution.md
|   +-- Reconciliation.md
|
+-- 05-AI-INFRASTRUCTURE/
|   +-- AI-Model-Gateway.md
|   +-- OpenAI-Integration.md
|   +-- Gemini-Integration.md
|   +-- AI-Decision-Contracts.md
|
+-- 06-DATA-INFRASTRUCTURE/
|   +-- Database-Design.md
|   +-- Market-Data.md
|   +-- Event-Storage.md
|   +-- Audit-Ledger.md
|
+-- 07-FRONTEND-AND-UX/
|   +-- Design-System.md
|   +-- Color-System.md
|   +-- Dashboard.md
|   +-- Trading-Workstation.md
|   +-- Position-Management-UI.md
|
+-- 08-SECURITY/
|   +-- Authentication.md
|   +-- Authorization.md
|   +-- Cookies-and-Sessions.md
|   +-- Credential-Management.md
|   +-- Threat-Model.md
|
+-- 09-QUANTITATIVE-RESEARCH/
|   +-- Backtesting.md
|   +-- Execution-Simulation.md
|   +-- Statistical-Validation.md
|   +-- Strategy-Lifecycle.md
|
+-- 10-OPERATIONS/
|   +-- Monitoring.md
|   +-- Logging.md
|   +-- Disaster-Recovery.md
|   +-- Deployment.md
|
+-- 11-TESTING/
|   +-- Unit-Testing.md
|   +-- Integration-Testing.md
|   +-- Broker-Testing.md
|   +-- Failure-Injection.md
|   +-- Live-Readiness.md
|
+-- 12-ROADMAP/
    +-- Development-Phases.md
    +-- Release-Criteria.md
    +-- Technical-Debt.md

```

# **30. Decisions and next steps**

My recommendation is to establish the engineering foundation before implementing individual trading algorithms.

I would not begin by writing BUY/SELL strategies. I would begin with the broker abstraction, event model, account state, risk infrastructure, order lifecycle and autonomous position management.

These components will determine whether every future strategy can operate safely and consistently.

**Decisions made / pending:** Proposed Python/Rust backend, Next.js frontend, event-driven architecture, Capital.com-first broker integration, ChatGPT/Gemini gateway and independent risk/position-management engines. Pending: formal ADR approval, execution-frequency requirements, initial risk policies and broker-spec verification.

**Next steps:** Establish the Airbase Trader Pro Master Technical Specification, then conduct the detailed component-by-component research and produce the implementation-ready architecture, database schema, API contracts, trading-engine specifications and development backlog.
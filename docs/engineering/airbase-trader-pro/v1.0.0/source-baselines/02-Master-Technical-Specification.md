<!-- Archival source baseline. Product branding normalized to Airbase Trader Pro on 2026-12-23; technical wording otherwise preserved. The consolidated governing specifications are in ../docs/. -->

# **AIRBASE TRADER PRO — Master Technical Specification**

## **Addendum 01: Extensible Libraries, User Customization, Operating States and Live Trading**

**Document status:** Proposed engineering specification\
**Architecture baseline:** Airbase Trader Pro Master Architecture\
**Release target:** V1, with scalability provisions for V2 and beyond\
**Broker:** Capital.com\
**Backend:** Python-first, with Rust for performance-critical components\
**Frontend:** Next.js, React and TypeScript\
**Execution model:** Demo and real-money intraday CFD trading

I consider these additions fundamental to Airbase, not optional enhancements.

They introduce four important architectural requirements:

1. **An extensible quantitative development environment:** Users can create, modify, import, test and manage indicators and trading strategies through the interface.
2. **A configurable trading environment:** Users can customize virtually all permitted operational and strategy parameters, with reliable restoration of defaults.
3. **A resource-conscious operating lifecycle:** Airbase can be completely taken offline and explicitly restarted, including synchronization of missing historical market data.
4. **A formal live-trading activation process:** Users can connect and verify real broker accounts, explicitly authorize live trading and receive unmistakable confirmation that real capital is at risk.

I would incorporate these requirements into the original architecture rather than implement them as independent features.

There are also two important safety distinctions:

- Taking Airbase offline stops its own operations; it cannot cancel or protect positions already held by the broker.
- Entering live broker credentials establishes connectivity, but must not automatically authorize trading. Live execution requires a separate, explicit authorization process.

# **1. New architectural components**

I propose adding six major subsystems.

| Component                          | Responsibility                                        |
| ---------------------------------- | ----------------------------------------------------- |
| Indicator Library Manager          | Manage built-in and user-defined indicators           |
| Strategy Library Manager           | Manage built-in and user-defined strategies           |
| Quantitative Development Studio    | Browser-based Python editor and testing environment   |
| Configuration Management Engine    | User customization, profiles and defaults             |
| Platform Lifecycle Manager         | Start, offline, initialization and recovery           |
| Live Trading Authorization Manager | Live account verification and execution authorization |

These components should be integrated with the existing strategy engine, market data engine, risk engine, broker abstraction and frontend.

## **Updated architecture**

```mermaid

flowchart TB
    UI["Airbase Control Center"]

    subgraph DEVELOPMENT["Quantitative Development Environment"]
        IDE["Python Strategy Studio"]
        IL["Indicator Library"]
        SL["Strategy Library"]
        VAL["Code Validation and Testing"]
        REG["Versioned Component Registry"]
    end

    subgraph CONTROL["Platform Control"]
        LIFE["Lifecycle Manager"]
        CONFIG["Configuration Manager"]
        AUTH["Live Authorization Manager"]
    end

    subgraph TRADING["Trading Core"]
        ORCH["Trading Orchestrator"]
        DATA["Market Data Engine"]
        STRAT["Strategy Engine"]
        PM["Position Management"]
        RISK["Risk Engine"]
        OMS["Order Management"]
    end

    subgraph BROKER["Broker Infrastructure"]
        DEMO["Demo Account"]
        LIVE["Live Account"]
    end

    UI --> IDE
    UI --> LIFE
    UI --> CONFIG
    UI --> AUTH

    IDE --> VAL
    VAL --> REG
    IL --> REG
    SL --> REG

    REG --> STRAT
    LIFE --> ORCH
    CONFIG --> ORCH
    AUTH --> OMS

    ORCH --> DATA
    DATA --> STRAT
    STRAT --> RISK
    RISK --> OMS
    OMS --> PM

    OMS --> DEMO
    OMS --> LIVE

```

One additional architectural rule: the development environment and trading runtime must be separate.

A user editing a strategy must never accidentally modify the code currently managing a live position.

# **2. Indicator Library Manager**

## **2.1 Purpose**

Airbase should include a dedicated indicator library containing built-in indicators and user-created indicators.

It should work as a reusable quantitative component repository.

Rather than implementing indicators separately inside every strategy, indicators should be independent, reusable and versioned components.

For example, one RSI implementation should be usable by:

- Multiple strategies.
- Multiple instruments.
- Multiple timeframes.
- Different indicator configurations.
- Backtesting.
- Demo trading.
- Live trading.

## **2.2 Built-in indicator collection**

I would divide the initial library into categories.

| Category         | Indicators                               |
| ---------------- | ---------------------------------------- |
| Trend            | SMA, EMA, WMA, HMA, VWMA                 |
| Momentum         | RSI, MACD, ROC, CCI, Stochastic          |
| Volatility       | ATR, Bollinger Bands, Keltner Channels   |
| Volume           | OBV, MFI, VWAP, Volume Oscillator        |
| Trend strength   | ADX, DMI                                 |
| Market structure | Swing High/Low, Pivot Points             |
| Price action     | Candle Patterns, Break of Structure      |
| Statistical      | Z-Score, Standard Deviation, Correlation |
| Advanced         | Supertrend, Ichimoku, Donchian Channels  |
| Custom           | User-created indicators                  |

These are the initial library candidates, not a requirement to activate every indicator in every strategy.

## **2.3 Indicator interface**

Every indicator should implement a standardized interface.

For example:

```python

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


@dataclass
class IndicatorMetadata:
    name: str
    version: str
    description: str
    inputs: dict[str, Any]


class Indicator(ABC):

    @abstractmethod
    def calculate(self, market_data):
        """Calculate indicator output."""
        raise NotImplementedError

    @abstractmethod
    def validate_parameters(self, parameters):
        """Validate indicator configuration."""
        raise NotImplementedError

    @abstractmethod
    def metadata(self) -> IndicatorMetadata:
        raise NotImplementedError

```

All indicators should produce standardized outputs with:

- Timestamp.
- Instrument.
- Timeframe.
- Indicator identifier.
- Indicator version.
- Parameter configuration.
- Calculated values.
- Data-quality status.

Indicators must also declare their data requirements and warm-up periods.

For example, an EMA with a period of 200 requires sufficient historical observations before its output can be considered ready.

## **2.4 Indicator customization**

Users should be able to:

- Create new indicators.
- Edit existing custom indicators.
- Duplicate indicators.
- Import Python files.
- Export Python files.
- Change parameters.
- Enable or disable indicators.
- Assign indicators to categories.
- Test indicators against historical data.
- Compare indicator versions.
- Restore original built-in implementations.

An important distinction:

**Restoring an indicator's default parameters is different from restoring its original source code.**

Airbase must support both operations separately.

## **2.5 Indicator Library interface**

The proposed interface:

```plaintext

+--------------------------------------------------------------+
| INDICATOR LIBRARY                          [+ Create Indicator]|
+--------------------------------------------------------------+
| Search indicators...              [Category] [My Indicators] |
+--------------------------------------------------------------+
| TREND                                                        |
|                                                              |
| EMA             Built-in      Version 1.0       [Open]        |
| SMA             Built-in      Version 1.0       [Open]        |
| HMA             Custom        Version 1.2       [Open]        |
|                                                              |
| MOMENTUM                                                     |
| RSI             Built-in      Version 1.0       [Open]        |
| MACD            Built-in      Version 1.0       [Open]        |
|                                                              |
| VOLATILITY                                                   |
| ATR             Built-in      Version 1.0       [Open]        |
| Supertrend      Custom        Version 2.1       [Open]        |
+--------------------------------------------------------------+

```

Each indicator should have a detail screen showing its source code, documentation, parameters, calculation output, dependencies and version history.

# **3. Strategy Library Manager**

This is a more substantial subsystem.

The Strategy Library should function as a complete strategy development and management environment.

It should be comparable in workflow to TradingView's Pine Script editor, but use Python as the primary strategy language.

I recommend Python because it is already the proposed primary backend language and has a mature quantitative ecosystem.

## **3.1 Built-in strategy categories**

I would organize the library into:

| Category        | Strategy families                                   |
| --------------- | --------------------------------------------------- |
| Trend following | EMA crossover, trend continuation                   |
| Momentum        | RSI momentum, MACD momentum                         |
| Breakout        | Donchian breakout, volatility breakout              |
| Mean reversion  | Bollinger reversal, statistical reversion           |
| Scalping        | Short-duration momentum and spread-aware strategies |
| Price action    | Swing structure, candle confirmation                |
| Volatility      | ATR expansion and compression                       |
| Multi-timeframe | Higher-timeframe confirmation                       |
| Hybrid          | Combined quantitative strategies                    |
| AI-assisted     | AI-supported market interpretation                  |
| Custom          | User-defined strategies                             |

Each strategy should be independently configurable and capable of using any compatible indicator from the Indicator Library.

## **3.2 Strategy development through the interface**

The user should have access to a dedicated Python development environment.

I recommend integrating:

Monaco Editor — the editor technology used by Visual Studio Code.

Documentation: [Monaco Editor documentation](https://microsoft.github.io/monaco-editor/?utm_source=chatgpt.com).

This provides:

- Syntax highlighting.
- Code completion.
- Error highlighting.
- Line numbering.
- Search and replace.
- Code formatting.
- Multiple open files.
- Keyboard shortcuts.
- Dark and light themes.
- Read-only protection for system files.

The editor should also integrate Python language-server functionality for code intelligence.

## **3.3 Strategy project structure**

Each strategy should be a small, independently managed project.

Example:

```plaintext
strategies/
│
├── built_in/
│   ├── ema_trend/
│   │   ├── strategy.py
│   │   ├── config.yaml
│   │   └── README.md
│   │
│   ├── rsi_momentum/
│   │   ├── strategy.py
│   │   ├── config.yaml
│   │   └── README.md
│
└── user/
    ├── custom_strategy_001/
    │   ├── strategy.py
    │   ├── config.yaml
    │   ├── README.md
    │   └── tests/
    │
    └── custom_strategy_002/
        ├── strategy.py
        ├── config.yaml
        └── README.md
```

The filesystem representation is illustrative. In production, the canonical source of truth should be a versioned component registry, with immutable releases and controlled storage.

## **3.4 Standard strategy contract**

All strategies must implement a common interface.

```python

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


@dataclass
class StrategyContext:
    instrument: str
    timeframe: str
    market_data: Any
    indicators: dict
    account_state: Any
    positions: list
    configuration: dict


@dataclass
class StrategyDecision:
    action: str
    instrument: str
    direction: str | None
    confidence: float
    reason: str
    metadata: dict


class BaseStrategy(ABC):

    @abstractmethod
    def initialize(self, context):
        pass

    @abstractmethod
    def evaluate(self, context) -> StrategyDecision:
        pass

    @abstractmethod
    def on_position_update(self, context):
        pass

    @abstractmethod
    def validate_configuration(self, config):
        pass

```

I would extend this contract with lifecycle hooks, warm-up requirements, dependency declarations and version compatibility.

Importantly, the strategy must not directly access the broker adapter.

It generates a decision or trade intent. The existing risk engine and OMS retain control of execution.

## **3.5 User-defined strategy example**

A simple illustrative strategy:

```python

class EMATrendStrategy(BaseStrategy):

    def initialize(self, context):
        self.fast_period = context.configuration["fast_period"]
        self.slow_period = context.configuration["slow_period"]

    def evaluate(self, context):

        fast = context.indicators["ema_fast"]
        slow = context.indicators["ema_slow"]

        if fast.current > slow.current:
            return StrategyDecision(
                action="BUY",
                instrument=context.instrument,
                direction="LONG",
                confidence=0.75,
                reason="Fast EMA above slow EMA",
                metadata={}
            )

        if fast.current < slow.current:
            return StrategyDecision(
                action="SELL",
                instrument=context.instrument,
                direction="SHORT",
                confidence=0.75,
                reason="Fast EMA below slow EMA",
                metadata={}
            )

        return StrategyDecision(
            action="NO_ACTION",
            instrument=context.instrument,
            direction=None,
            confidence=0.0,
            reason="No directional alignment",
            metadata={}
        )

    def on_position_update(self, context):
        return None

    def validate_configuration(self, config):
        assert config["fast_period"] < config["slow_period"]

```

This example demonstrates the programming interface only. It is not a validated trading strategy.

## **3.6 Strategy lifecycle and versioning**

I would introduce the following strategy states:

| State       | Meaning                                 |
| ----------- | --------------------------------------- |
| Draft       | Being developed                         |
| Validating  | Syntax and structural validation        |
| Testing     | Running unit and integration tests      |
| Backtesting | Historical evaluation                   |
| Approved    | Passed deployment requirements          |
| Active      | Eligible for execution                  |
| Suspended   | Temporarily disabled                    |
| Archived    | Retained but unavailable for deployment |

A strategy must never be edited in place while an existing live deployment is using that version.

Instead:

1. User edits the source.
2. Airbase creates a new draft version.
3. The draft is validated.
4. Tests and backtests are executed.
5. The user approves the version.
6. The new version is deployed.
7. Existing positions retain their original management policy unless a separately validated migration is authorized.

This avoids unpredictable changes to active trading behavior.

# **4. Quantitative Development Studio — Code execution security**

This is one of the most important security decisions in the new architecture.

Allowing users to upload and execute Python files creates a potential arbitrary-code-execution vulnerability.

A malicious or defective strategy could:

- Access broker credentials.
- Read application files.
- Access other users' strategies.
- Consume excessive CPU or memory.
- Create infinite loops.
- Make unauthorized network requests.
- Interfere with another strategy.
- Attempt to modify the operating system.

Therefore, the strategy editor and runtime must be isolated from the core application.

## **4.1 Recommended execution architecture**

```mermaid

flowchart TB
    USER["User"]
    IDE["Quantitative Development Studio"]
    REG["Strategy Registry"]
    VALID["Static Analysis and Validation"]
    TEST["Testing Environment"]
    SANDBOX["Isolated Strategy Runtime"]
    SDK["Restricted Airbase SDK"]
    ENGINE["Strategy Engine"]
    RISK["Independent Risk Engine"]
    OMS["Order Management"]

    USER --> IDE
    IDE --> REG
    REG --> VALID
    VALID --> TEST
    TEST --> SANDBOX
    SANDBOX --> SDK
    SDK --> ENGINE
    ENGINE --> RISK
    RISK --> OMS

```

## **4.2 Execution restrictions**

I recommend:

- Dedicated isolated execution containers.
- Non-root processes.
- Read-only system files.
- Restricted filesystem access.
- No unrestricted network access.
- No broker credentials inside the sandbox.
- CPU and memory limits.
- Execution timeouts.
- Process termination controls.
- Dependency allowlisting.
- Package vulnerability scanning.
- Strategy-specific resource quotas.

For stronger isolation, evaluate dedicated microVMs or hardened sandbox runtimes rather than assuming ordinary Docker containers alone provide sufficient security.

Potential technologies to evaluate include:

- gVisor.
- Firecracker.
- WebAssembly.

The selected solution must be validated against the actual threat model.

## **4.3 Strategy SDK**

Users should interact with Airbase through a documented SDK.

The SDK should expose:

- Market data.
- Historical candles.
- Indicator calculations.
- Strategy configuration.
- Position information.
- Portfolio snapshots.
- Market regime.
- Trade-intent generation.
- Position-management recommendations.

It should not expose:

- Broker passwords.
- API keys.
- Session tokens.
- Arbitrary broker endpoints.
- Database credentials.
- Unrestricted operating-system access.

A strategy should be able to request an operation, but the trading core must authorize and execute it.

## **4.4 Dependency management**

Users should be able to declare dependencies.

For example:

```plaintext
numpy
pandas
pandas-ta
scipy
```

However, I would not allow unrestricted `pip install` access from the live strategy runtime.

Instead:

1. User declares dependencies.
2. Airbase checks the package registry.
3. Dependencies are scanned.
4. Compatible versions are resolved.
5. A reproducible environment is built.
6. The environment is approved.
7. The strategy executes against that fixed environment.

This avoids a package update unexpectedly changing the behavior of an active strategy.

# **5. Configuration Management Engine**

I agree with your requirement that users must not be restricted to predefined settings.

The system should offer extensive customization while protecting mandatory safety constraints.

I would create a dedicated **Configuration Management Engine (CME)**.

## **5.1 Configuration hierarchy**

There should be five configuration layers.

| Layer                    | Description                       |
| ------------------------ | --------------------------------- |
| System Defaults          | Original Airbase factory settings |
| User Preferences         | User-specific settings            |
| Strategy Configuration   | Strategy-specific parameters      |
| Instrument Configuration | Instrument-specific parameters    |
| Runtime Overrides        | Temporary operational changes     |

The effective configuration should be resolved according to a documented precedence hierarchy.

For example:

```plaintext
Factory defaults
      ↓
User configuration
      ↓
Strategy configuration
      ↓
Instrument-specific overrides
      ↓
Authorized runtime overrides
      ↓
Effective configuration
```

Mandatory risk policies are not part of this override hierarchy. They are enforced independently.

## **5.2 What users should be able to customize**

I would divide settings into the following categories.

**A. General platform settings**

- Interface language.
- Theme.
- Time zone.
- Number formatting.
- Default chart layout.
- Notification preferences.
- Dashboard arrangement.

**B. Trading settings**

- Normal or hedging mode.
- Asset-class activation.
- Instrument selection.
- Trading sessions.
- Timeframes.
- Maximum concurrent positions.
- Strategy allocation.
- Trading frequency constraints.

**C. Strategy settings**

- Indicator periods.
- Entry conditions.
- Exit conditions.
- Confirmation requirements.
- Time filters.
- Volatility thresholds.
- Trend filters.
- Momentum thresholds.
- Partial profit conditions.
- Trailing stop parameters.

**D. Position-management settings**

- Break-even activation.
- Break-even offset.
- Trailing activation.
- Trailing distance.
- Partial profit percentages.
- Maximum holding time.
- Early exit conditions.
- Position reduction conditions.

**E. AI settings**

- Preferred provider.
- Model selection.
- Model fallback.
- Analysis frequency.
- Maximum response latency.
- AI analysis budget.
- Confidence thresholds.
- AI-assisted versus deterministic strategy mode.

**F. Market-data settings**

- Historical lookback.
- Timeframes.
- Instrument subscriptions.
- Data refresh policy.
- Historical synchronization policy.

**G. Risk settings**

- Risk per trade.
- Maximum daily loss.
- Maximum drawdown.
- Exposure ceilings.
- Correlation limits.
- Margin utilization limits.

For risk settings, users may customize within an explicitly approved account-level safety envelope.

Users must not be able to disable mandatory protection, bypass broker restrictions or raise limits beyond the system's enforced maximums.

## **5.3 Advanced configuration editor**

I would provide two modes.

**Basic Mode**

Simple controls:

- Sliders.
- Dropdowns.
- Toggle switches.
- Numeric fields.
- Preset configurations.

**Advanced Mode**

Full access to:

- Numeric parameters.
- Custom conditions.
- Strategy-specific configuration.
- Advanced thresholds.
- JSON/YAML configuration where appropriate.
- Configuration validation.
- Parameter comparison.

This gives inexperienced users accessibility without restricting advanced users.

## **5.4 Configuration versioning**

Every configuration change should create a new version.

Example:

```plaintext
Configuration: EURUSD Intraday Profile

Version 1.0 — Factory Default
Version 1.1 — User Modified
Version 1.2 — User Modified
Version 1.3 — Experimental

Active: Version 1.2
```

Airbase should retain:

- Previous value.
- New value.
- User.
- Timestamp.
- Reason, where provided.
- Configuration version.
- Affected strategies.
- Whether the change requires redeployment.

## **5.5 Restore default settings**

This must be implemented as a first-class feature.

I propose three separate actions:

| Action                        | Result                               |
| ----------------------------- | ------------------------------------ |
| Reset current parameter       | Restore one parameter                |
| Restore category defaults     | Restore an entire settings category  |
| Restore factory configuration | Restore the original system defaults |

The factory configuration should be immutable and versioned.

Restoring defaults must not delete custom strategies, indicators, broker connections or historical trading records.

There should also be a confirmation dialog showing which settings will change.

## **5.6 Configuration safety**

Not all configuration changes should take effect immediately.

For example:

| Setting                    | Application                             |
| -------------------------- | --------------------------------------- |
| Theme                      | Immediate                               |
| Chart preferences          | Immediate                               |
| Indicator display          | Immediate                               |
| Strategy parameters        | New strategy deployment                 |
| Position-management policy | Controlled policy migration             |
| Broker connection          | Reconnection process                    |
| Risk policy                | Validation and authorization            |
| Trading mode               | Broker synchronization and confirmation |

This avoids unexpected behavior in active positions.

# **6. Platform Lifecycle Manager — START and OFFLINE**

This is a major architectural addition.

I would implement a dedicated **Platform Lifecycle Manager (PLM)** responsible for controlling the operational state of Airbase.

The START and OFFLINE controls should not simply enable and disable a frontend button.

They must control actual background operations, broker communication, market subscriptions, historical synchronization and trading engines.

## **6.1 Proposed operating states**

I recommend the following states:

| State         | Description                                          |
| ------------- | ---------------------------------------------------- |
| OFFLINE       | Platform operational services stopped                |
| STARTING      | Initializing components                              |
| SYNCHRONIZING | Retrieving missing historical data                   |
| VALIDATING    | Checking readiness                                   |
| READY         | Fully initialized, no automated entries              |
| MONITORING    | Receiving market data and analyzing                  |
| MANAGING      | Managing existing positions without opening new ones |
| TRADING       | Automated trading authorized and active              |
| STOPPING      | Shutting down operational components                 |
| DEGRADED      | One or more critical components unavailable          |
| RECOVERING    | Reconstructing state and reconciling with broker     |

I would distinguish READY from TRADING.

Starting Airbase must never automatically mean that it starts placing trades.

## **6.2 Operating lifecycle**

```mermaid

stateDiagram-v2
    [*] --> OFFLINE

    OFFLINE --> STARTING: User presses START
    STARTING --> SYNCHRONIZING: Services initialized
    STARTING --> DEGRADED: Initialization failure

    SYNCHRONIZING --> VALIDATING: Data synchronized
    SYNCHRONIZING --> DEGRADED: Data retrieval failure

    VALIDATING --> READY: All checks passed
    VALIDATING --> DEGRADED: Validation failed

    READY --> MONITORING: Enable monitoring
    MONITORING --> MANAGING: Enable position management
    MANAGING --> TRADING: Authorize live or demo automation

    TRADING --> MANAGING: Stop new entries
    MANAGING --> MONITORING: Stop position management
    MONITORING --> STOPPING: User requests OFFLINE
    READY --> STOPPING: User requests OFFLINE
    DEGRADED --> RECOVERING: Recovery initiated
    RECOVERING --> VALIDATING: State reconciled

    STOPPING --> OFFLINE: Shutdown complete

```

The lifecycle manager should enforce valid transitions rather than allow arbitrary component activation.

## **6.3 START button behavior**

When the user presses START, Airbase should execute a predefined initialization sequence.

**Step 1 — Initialize core infrastructure**
- Load application configuration.
- Load enabled strategies.
- Load indicator registry.
- Initialize databases.
- Initialize event infrastructure.
- Initialize monitoring.
- Validate configuration versions.

**Step 2 — Connect to broker**

- Establish authentication.
- Verify account identity.
- Verify demo/live account environment.
- Retrieve account configuration.
- Retrieve trading mode.
- Retrieve available instruments.
- Retrieve open positions.
- Retrieve working orders.

**Step 3 — Synchronize historical market data**

This is an important requirement.

Airbase should not retrieve the entire historical dataset every time it starts.

It should calculate exactly what data is missing.

For each instrument and timeframe, maintain a synchronization watermark.

For example:

```plaintext
Instrument: EURUSD
Timeframe: M1

Latest stored candle:
2026-12-21 18:35:00

Latest required candle:
2026-12-22 06:15:00

Action:
Retrieve missing historical data.
```

The actual range must account for candle completeness, timestamp alignment, market closures and data corrections.

The synchronization engine should:

1. Identify enabled instruments.
2. Identify required timeframes.
3. Read the last successfully stored observations.
4. Calculate missing intervals.
5. Retrieve missing data from the broker.
6. Validate timestamps and prices.
7. Remove duplicates.
8. Resolve overlaps and corrections.
9. Persist the data.
10. Update the synchronization watermark.

It should also verify that sufficient historical data exists for every enabled indicator and strategy warm-up period.

**Important:** Capital.com's available historical data depth, candle limits, pagination and request constraints must be verified against the current API specification. Historical synchronization must support partial completion and resumption.

**Step 4 — Restore operational state**

- Restore active strategy versions.
- Restore strategy configurations.
- Restore position-management state.
- Reconcile all open broker positions.
- Reconcile pending orders.
- Restore monitoring subscriptions.

**Step 5 — Validate readiness**

Check:

- Broker connectivity.
- Account identity.
- Market-data freshness.
- Historical-data completeness.
- Strategy compatibility.
- Indicator availability.
- Risk engine health.
- OMS health.
- Position manager health.
- Clock synchronization.
- Configuration validity.

**Step 6 — Declare READY**

The system displays a readiness report.

No new trade should be executed simply because initialization succeeded.

## **6.4 Offline button behavior**

The OFFLINE command should initiate a controlled shutdown.

Its responsibilities:

1. Block all new trading commands.
2. Disable strategy execution.
3. Stop AI analysis jobs.
4. Stop indicator calculations.
5. Unsubscribe from market data.
6. Close WebSocket connections.
7. Stop market-data ingestion.
8. Cancel unnecessary polling.
9. Stop historical synchronization.
10. Stop background schedulers.
11. Flush pending persistence operations.
12. Save lifecycle state.
13. Close broker API sessions where appropriate.
14. Stop operational workers.
15. Confirm OFFLINE.

The backend must reject any new trading command once the offline transition begins.

## **6.5 Important distinction: OFFLINE versus protecting existing positions**

There is one unavoidable financial consequence.

When Airbase is completely offline:

- It cannot monitor open positions.
- It cannot update trailing stops.
- It cannot evaluate exit conditions.
- It cannot react to changing market conditions.
- It cannot request broker information.
- It cannot close positions through its own trading engine.

Broker-side stop-loss and take-profit orders may remain active, but their existence and validity must be confirmed before shutdown.

I would therefore provide an additional option:

**OFFLINE — With Existing Positions**

Before shutdown, Airbase checks whether broker-confirmed protective orders exist for every open position.

If protection is missing, the system warns the user and requires an explicit decision.

It must never falsely imply that offline positions are being managed.

There should also be a separate MANAGE ONLY mode, which keeps market data and position management operational but blocks new entries.

## **6.6 Resource optimization**

The offline state should minimize resource consumption.

| Resource                   | OFFLINE behavior                            |
| -------------------------- | ------------------------------------------- |
| Market WebSocket           | Disconnected                                |
| Market polling             | Stopped                                     |
| AI requests                | Stopped                                     |
| Strategy processing        | Stopped                                     |
| Indicator calculations     | Stopped                                     |
| Historical synchronization | Stopped                                     |
| Background trading tasks   | Stopped                                     |
| Broker session             | Closed where appropriate                    |
| Database                   | Available for user access if locally hosted |
| Audit records              | Preserved                                   |
| Configuration              | Preserved                                   |
| Historical data            | Preserved                                   |

The frontend can remain available even when trading services are offline.

I recommend this because users should still be able to inspect historical performance, edit strategies and change configurations without starting broker connectivity.

If the entire backend infrastructure is powered down, however, a remote frontend cannot continue to access it. That is a deployment-level decision.

# **7. Live Trading Authorization Manager**

This requirement must be treated as a formal financial authorization workflow.

Airbase must support both:

- Demo trading.
- Live trading using real capital.

Live trading should be a core V1 capability, not a future feature.

## **7.1 Account connection workflow**

I propose the following process.

```mermaid

flowchart TD
    A["Connect Broker"] --> B["Select Capital.com"]
    B --> C["Enter Broker Credentials"]
    C --> D["Authenticate Securely"]
    D --> E{"Authentication Successful?"}
    E -->|No| F["Display Error"]
    E -->|Yes| G["Retrieve Account Information"]
    G --> H["Identify Account Environment"]
    H --> I{"Demo or Live?"}
    I -->|Demo| J["Demo Account Verification"]
    I -->|Live| K["Live Account Verification"]
    K --> L["Display Real Capital Warning"]
    L --> M["Explicit User Confirmation"]
    M --> N{"Confirmed?"}
    N -->|No| O["Keep Live Trading Disabled"]
    N -->|Yes| P["Enable Live Authorization"]
    J --> Q["Account Connected"]
    P --> Q

```

The environment must be identified from the broker's authoritative account information, not from a user-entered label.

## **7.2 Live-account verification**

I would require the following checks:

1. Broker authentication succeeded.
2. The connected account is identified.
3. The account is confirmed as LIVE.
4. Account currency is retrieved.
5. Available equity is retrieved.
6. Available margin is retrieved.
7. Trading permissions are verified.
8. Instrument availability is checked.
9. Broker trading mode is identified.
10. Risk policies are validated.
11. Required protective-order capabilities are checked.
12. The user explicitly authorizes live trading.

Credentials alone must never activate live execution.

## **7.3 Live account confirmation window**

This should be a prominent, unambiguous confirmation dialog.

The following is the proposed design.

```plaintext

+------------------------------------------------------+
|                 LIVE ACCOUNT VERIFIED                |
|                                                      |
|                    ⚠ WARNING                         |
|                                                      |
|       You are connected to a REAL trading account.   |
|                                                      |
|       Trading operations will use REAL MONEY.       |
|                                                      |
|------------------------------------------------------|
|                                                      |
| Broker:           Capital.com                        |
| Account:          LIVE                               |
| Account Currency: USD                                |
| Available Equity: [Broker-reported value]            |
| Trading Mode:     Normal / Hedging                   |
|                                                      |
|------------------------------------------------------|
|                                                      |
| Automated trading can result in financial losses.   |
| Stop-loss orders do not guarantee the exact exit    |
| price under all market conditions.                  |
|                                                      |
| You must explicitly authorize live trading.         |
|                                                      |
| [ CANCEL ]           [ AUTHORIZE LIVE TRADING ]      |
+------------------------------------------------------+

```

The dialog should use a red warning accent and require an explicit affirmative action.

The system should also display a persistent LIVE indicator throughout the trading interface.

A suitable header:

```plaintext
AIRBASE TRADER PRO   ● LIVE ACCOUNT   Capital.com
```

The LIVE indicator should never depend on a frontend setting alone. It must reflect the verified backend account state.

## **7.4 Authorization must be separate from connectivity**

I would maintain separate states:

| Account connection | Live authorization | Result                                               |
| ------------------ | ------------------ | ---------------------------------------------------- |
| Disconnected       | Disabled           | No trading                                           |
| Connected demo     | Disabled           | Demo monitoring only                                 |
| Connected demo     | Enabled            | Demo execution permitted                             |
| Connected live     | Disabled           | Live account read-only                               |
| Connected live     | Enabled            | Live execution permitted, subject to all risk checks |

A user can connect a real account to inspect balances and positions without authorizing new trades.

## **7.5 Live authorization expiration**

Live authorization should be revocable and should not silently persist forever.

I propose:

- Authorization tied to a specific broker account.
- Authorization tied to a specific environment.
- Authorization tied to an approved risk-policy version.
- Reauthentication for sensitive changes.
- Explicit revocation.
- Audit records for every activation.
- Automatic suspension after critical security or account-state changes.

Authorization must be checked by the backend for every order command.

The frontend cannot grant itself live execution privileges.

## **7.6 Preventing accidental demo/live confusion**

I would introduce several independent protections:

- Persistent LIVE or DEMO status.
- Different visual treatments.
- Account identity displayed in the trading workstation.
- Explicit account switching confirmation.
- Backend environment validation.
- Live-order authorization validation.
- Audit events for account changes.

There should never be an ambiguous account selection such as simply displaying `Capital.com` without showing whether the account is demo or live.

# **8. Start, Offline and live-trading user interface**

I would make platform lifecycle control a permanent part of the application header.

Proposed layout:

```plaintext

+--------------------------------------------------------------------+
| AIRBASE TRADER PRO      ● OFFLINE       Account: LIVE       [START]        |
+--------------------------------------------------------------------+
|                                                                    |
| Platform Status                                                    |
|                                                                    |
| Broker Connection       DISCONNECTED                               |
| Market Data              STOPPED                                   |
| Strategy Engine          STOPPED                                   |
| Indicator Engine         STOPPED                                   |
| Position Manager         STOPPED                                   |
| AI Intelligence          STOPPED                                   |
|                                                                    |
| Last Successful Start: 2026-12-21 18:35                            |
| Historical Data Status: Saved                                      |
|                                                                    |
+--------------------------------------------------------------------+

```

When the user presses START, the interface should transition to a startup progress screen.

```plaintext

+---------------------------------------------------------------+
|                    STARTING AIRBASE TRADER PRO                         |
+---------------------------------------------------------------+
|                                                               |
| [✓] Loading configuration                                     |
| [✓] Initializing trading infrastructure                       |
| [✓] Connecting to Capital.com                                  |
| [✓] Verifying account                                         |
| [~] Synchronizing historical data                             |
| [ ] Restoring strategies                                      |
| [ ] Reconciling open positions                                |
| [ ] Validating risk engine                                    |
| [ ] Final readiness checks                                    |
|                                                               |
| Current operation: Historical data synchronization            |
|                                                               |
| Platform status: SYNCHRONIZING                                |
+---------------------------------------------------------------+

```

The progress screen should display actual operations, not fabricated percentages.

Once initialization completes:

```plaintext
AIRBASE TRADER PRO — READY

Broker: Connected
Account: LIVE
Historical data: Synchronized
Strategies: Validated
Risk engine: Operational
Position manager: Operational
Market data: Ready

Automated trading: NOT AUTHORIZED
```

This is an important distinction: a live account can be connected while the trading engine remains inactive.

# **9. Updated database architecture**

These additions require new database entities.

| Table                         | Purpose                            |
| ----------------------------- | ---------------------------------- |
| `indicator_definitions`       | Indicator metadata                 |
| `indicator_versions`          | Indicator source versions          |
| `indicator_parameters`        | Indicator configuration            |
| `strategy_definitions`        | Strategy metadata                  |
| `strategy_versions`           | Immutable strategy versions        |
| `strategy_dependencies`       | Package and indicator dependencies |
| `strategy_deployments`        | Active strategy deployments        |
| `strategy_tests`              | Validation results                 |
| `configuration_profiles`      | User configuration profiles        |
| `configuration_versions`      | Configuration history              |
| `configuration_defaults`      | Factory defaults                   |
| `configuration_overrides`     | Customized settings                |
| `platform_lifecycle_events`   | Start/offline history              |
| `platform_component_states`   | Runtime component health           |
| `data_sync_checkpoints`       | Historical synchronization state   |
| `broker_account_environments` | Demo/live identification           |
| `live_authorizations`         | Live execution permissions         |
| `authorization_events`        | Authorization history              |
| `strategy_execution_sessions` | Isolated execution environments    |

## **9.1 Historical synchronization model**

I would maintain synchronization checkpoints by:

```plaintext
broker_id
account_id
instrument_id
timeframe
data_type
last_successful_timestamp
last_sync_timestamp
data_version
status
```

This permits incremental retrieval and recovery after interrupted synchronization.

## **9.2 Live authorization model**

A live authorization record should contain:

```plaintext
authorization_id
user_id
broker_account_id
account_environment
authorization_status
risk_policy_version
authorized_at
expires_at
revoked_at
authentication_reference
```

Never store raw passwords, API keys or session tokens in this table.

The authorization record should reference the secure credential and session management systems.

# **10. Updated API architecture**

I would introduce the following backend API groups.

| API group                | Example endpoints                   |
| ------------------------ | ----------------------------------- |
| Indicator Library        | `/api/v1/indicators`                |
| Strategy Library         | `/api/v1/strategies`                |
| Strategy Versions        | `/api/v1/strategies/{id}/versions`  |
| Code Validation          | `/api/v1/strategies/{id}/validate`  |
| Backtesting              | `/api/v1/backtests`                 |
| Configuration            | `/api/v1/configuration`             |
| Factory Defaults         | `/api/v1/configuration/defaults`    |
| Platform Lifecycle       | `/api/v1/platform/start`            |
| Platform Shutdown        | `/api/v1/platform/offline`          |
| Platform Status          | `/api/v1/platform/status`           |
| Historical Sync          | `/api/v1/market-data/synchronize`   |
| Broker Accounts          | `/api/v1/broker/accounts`           |
| Account Verification     | `/api/v1/broker/accounts/verify`    |
| Live Authorization       | `/api/v1/live/authorization`        |
| Authorization Revocation | `/api/v1/live/authorization/revoke` |

The API should use asynchronous jobs for operations that may take time, particularly historical synchronization and strategy backtesting.

The frontend should receive progress through WebSocket or server-sent events.

All state-changing operations require authorization, validation, audit logging and appropriate CSRF protection.

# **11. Updated project structure**

I would update the repository structure to accommodate the new subsystems.

```plaintext

AIRBASE-OS/
│
├── apps/
│   ├── backend/
│   │   ├── api/
│   │   ├── core/
│   │   ├── domains/
│   │   │   ├── indicators/
│   │   │   ├── strategies/
│   │   │   ├── configuration/
│   │   │   ├── lifecycle/
│   │   │   ├── authorization/
│   │   │   ├── broker/
│   │   │   ├── market_data/
│   │   │   ├── risk/
│   │   │   ├── positions/
│   │   │   ├── execution/
│   │   │   └── portfolio/
│   │   └── infrastructure/
│   │
│   ├── frontend/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── dashboard/
│   │   │   ├── indicator_library/
│   │   │   ├── strategy_library/
│   │   │   ├── code_studio/
│   │   │   ├── configuration/
│   │   │   ├── lifecycle/
│   │   │   ├── broker_accounts/
│   │   │   ├── live_authorization/
│   │   │   └── risk_center/
│   │   └── design_system/
│   │
│   └── strategy_runtime/
│       ├── sandbox/
│       ├── sdk/
│       ├── validators/
│       ├── dependency_manager/
│       └── execution_manager/
│
├── libraries/
│   ├── builtin_indicators/
│   ├── builtin_strategies/
│   ├── common/
│   └── schemas/
│
├── research/
│   ├── backtesting/
│   ├── simulation/
│   ├── optimization/
│   └── validation/
│
├── infrastructure/
│   ├── docker/
│   ├── monitoring/
│   ├── security/
│   └── deployment/
│
├── database/
│   ├── migrations/
│   └── schemas/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── security/
│   ├── broker/
│   ├── lifecycle/
│   └── execution/
│
└── documentation/
    ├── architecture/
    ├── trading_engine/
    ├── risk_management/
    ├── broker_integration/
    ├── quantitative_studio/
    ├── configuration/
    ├── lifecycle/
    ├── live_trading/
    ├── security/
    └── operations/

```

This structure gives us clear separation between the trading runtime, user development environment and application interface.

It also makes it possible to expand the platform without rewriting its foundational components.

# **12. New Architecture Decision Records**

I would formally add these decisions to the original ADR register.

| ADR     | Decision                                                | Priority |
| ------- | ------------------------------------------------------- | -------- |
| ADR-016 | Independent Indicator Library                           | Critical |
| ADR-017 | Versioned Strategy Library                              | Critical |
| ADR-018 | Browser-based Python Development Studio                 | High     |
| ADR-019 | Isolated Strategy Execution Runtime                     | Critical |
| ADR-020 | User-configurable Parameter Framework                   | Critical |
| ADR-021 | Immutable Factory Defaults                              | Critical |
| ADR-022 | Configuration Versioning and Rollback                   | High     |
| ADR-023 | Dedicated Platform Lifecycle Manager                    | Critical |
| ADR-024 | Complete Offline Operational State                      | Critical |
| ADR-025 | Incremental Historical Data Synchronization             | Critical |
| ADR-026 | Independent Demo/Live Account Identification            | Critical |
| ADR-027 | Explicit Live Trading Authorization                     | Critical |
| ADR-028 | Live Account Persistent Visual Identification           | Critical |
| ADR-029 | Separate Trading Authorization from Broker Connectivity | Critical |
| ADR-030 | Strategy Runtime Isolation                              | Critical |

# **13. Updated V1 acceptance criteria**

I would not consider these features complete until they pass measurable acceptance tests.

| Requirement              | Acceptance test                                                           |
| ------------------------ | ------------------------------------------------------------------------- |
| Indicator library        | User can create, edit, import and export indicators                       |
| Strategy library         | User can create and update strategies                                     |
| Python editor            | Syntax highlighting and validation work                                   |
| Strategy isolation       | Strategy cannot access broker credentials                                 |
| Strategy versioning      | Active deployment remains unchanged when a draft is edited                |
| Configuration            | User can change permitted parameters                                      |
| Factory reset            | Original default settings can be restored                                 |
| Configuration rollback   | Previous configuration can be recovered                                   |
| START                    | All required components initialize correctly                              |
| Historical sync          | Missing data is retrieved without unnecessary full downloads              |
| Interrupted sync         | Synchronization resumes safely                                            |
| Readiness validation     | Incomplete components prevent READY status                                |
| OFFLINE                  | No new broker or market-data requests originate from the offline platform |
| Position safety          | Existing broker positions and their protection are clearly disclosed      |
| Demo trading             | Demo account can execute approved strategies                              |
| Live connection          | Real account identity is verified                                         |
| Live authorization       | Explicit user approval is required                                        |
| Live confirmation        | Clear REAL MONEY warning is displayed                                     |
| Authorization revocation | New live orders are blocked                                               |
| Account switching        | Environment changes are independently verified                            |
| Audit                    | All critical operations are recorded                                      |

## **13.1 Additional critical acceptance tests**

I would also test these scenarios:

**Scenario A — Server restart with open live positions**

- Airbase restarts.
- Existing positions are discovered from the broker.
- Position quantities are reconciled.
- Existing stops are verified.
- Strategy-management state is restored.
- No duplicate orders are generated.

**Scenario B — User presses OFFLINE during synchronization**

- Synchronization stops.
- Completed data is preserved.
- Incomplete checkpoints are retained.
- No new broker requests are generated after shutdown completion.

**Scenario C — User modifies an active strategy**

- Existing deployment remains unchanged.
- A new version is created.
- Validation runs independently.
- The new version cannot enter production without approval.

**Scenario D — Live account credentials are entered**

- Account authentication succeeds.
- Account environment is identified.
- Live warning appears.
- Trading remains disabled until explicit authorization.

**Scenario E — AI provider becomes unavailable**

- The strategy runtime remains stable.
- Risk enforcement remains operational.
- Existing deterministic position policies continue according to configuration.
- New AI-dependent decisions are suspended or handled by the configured fallback policy.

**Scenario F — Broker becomes unavailable while Airbase is online**

- Market data is marked stale.
- New entries are blocked.
- Uncertain order states are reconciled when connectivity returns.
- The platform enters DEGRADED rather than falsely reporting READY or TRADING.

# **14. Revised development priorities**

The new requirements change the development order slightly.

I would now structure V1 as follows:

| Development stage | Deliverable                                | Priority |
| ----------------- | ------------------------------------------ | -------- |
| 1                 | Core architecture and database             | Critical |
| 2                 | Security and authentication                | Critical |
| 3                 | Broker adapter and account verification    | Critical |
| 4                 | Platform lifecycle manager                 | Critical |
| 5                 | Market data and historical synchronization | Critical |
| 6                 | Risk engine and OMS                        | Critical |
| 7                 | Position management engine                 | Critical |
| 8                 | Indicator library                          | High     |
| 9                 | Strategy library and SDK                   | Critical |
| 10                | Isolated Python runtime                    | Critical |
| 11                | Configuration manager                      | High     |
| 12                | Backtesting and validation                 | Critical |
| 13                | Live authorization                         | Critical |
| 14                | AI integration                             | High     |
| 15                | Frontend development studio                | High     |
| 16                | Full integration and security testing      | Critical |

The frontend and backend can be developed in parallel once their contracts have been established.

One important adjustment: live trading capability must be implemented and tested in V1, but actual real-money activation should remain gated until all operational acceptance criteria are met.

# **15. Additional capabilities I recommend**

There are five features I would add because they naturally follow from your new requirements.

### **15.1 Strategy marketplace — private initially**

A user should eventually be able to maintain a private library of strategies and indicators and optionally import/export packages.

Future capabilities could include:

- Strategy sharing.
- Indicator sharing.
- Versioned packages.
- Strategy documentation.
- Dependency manifests.
- Compatibility checks.
- Digital signatures.
- Optional community marketplace.

I would not introduce public strategy distribution in the initial release. Security and reproducibility should come first.

### **15.2 Strategy comparison laboratory**

Users should be able to compare two or more strategies using identical:

- Instruments.
- Historical periods.
- Starting capital.
- Transaction costs.
- Execution assumptions.
- Risk policies.

This would provide a meaningful comparison rather than comparing isolated backtest results.

### **15.3 User trading profiles**

I would introduce named configuration profiles.

For example:

```plaintext
Trading Profiles
│
├── Conservative Intraday
├── Balanced Intraday
├── Momentum Trading
├── Scalping Research
└── My Custom Profile
```

These are configuration templates, not promises about risk or profitability.

Users can switch profiles while Airbase validates their compatibility with active positions and strategies.

### **15.4 Strategy deployment manager**

The user should be able to deploy:

- One strategy to one instrument.
- One strategy to multiple instruments.
- Multiple strategies to different instruments.
- Multiple strategies to the same instrument under portfolio coordination.

The system must prevent uncontrolled duplicate exposure when strategies independently identify the same opportunity.

### **15.5 Resource utilization dashboard**

Because you specifically want OFFLINE to minimize unnecessary consumption, I would add:

- CPU utilization.
- Memory utilization.
- Market-data bandwidth.
- Broker API request usage.
- WebSocket subscription count.
- AI request consumption.
- Database activity.
- Strategy runtime utilization.

The user should be able to see the difference between resource consumption in OFFLINE, READY, MONITORING and TRADING states.

# **16. Final engineering decisions**

I would formally incorporate your additions into the Airbase Trader Pro baseline with the following decisions:

| Feature               | Final architectural decision                             |
| --------------------- | -------------------------------------------------------- |
| Indicator Library     | Built-in and user-defined indicators                     |
| Strategy Library      | Built-in and user-defined strategies                     |
| Programming language  | Python as primary strategy language                      |
| Code editor           | Monaco Editor                                            |
| Strategy execution    | Isolated execution environment                           |
| User customization    | Advanced configuration system                            |
| Default restoration   | Immutable factory defaults                               |
| Configuration history | Versioning and rollback                                  |
| START                 | Full initialization and readiness validation             |
| OFFLINE               | Complete shutdown of trading and broker communication    |
| Historical data       | Incremental synchronization                              |
| Demo trading          | Supported                                                |
| Live trading          | Mandatory V1 capability                                  |
| Live verification     | Broker-confirmed account environment                     |
| Live authorization    | Separate explicit approval                               |
| Live confirmation     | Persistent visual identification and confirmation dialog |
| Position management   | Independent autonomous subsystem                         |

## **My final recommendation: one additional architectural principle**

**Airbase must separate development, configuration, authorization and execution.**

These are four independent responsibilities:

1. A user can develop a strategy without deploying it.
2. A user can configure a strategy without activating it.
3. A user can connect a live account without authorizing trading.
4. A user can authorize trading without bypassing risk controls.

This separation will make Airbase substantially safer, easier to maintain and more scalable.

I would now consider the following the foundational engineering scope for Airbase Trader Pro:

- The original Master Architecture.
- This Addendum 01.
- The 30 Architecture Decision Records.
- The V1 acceptance criteria.
- The updated repository structure.

The next engineering deliverable should be the **Airbase Trader Pro Technical Design Package (TDP-001)**, containing implementation-ready domain models, PostgreSQL schemas, Python interfaces, API contracts, event definitions, lifecycle state machines, security controls and integration specifications.

We should establish these contracts before allowing individual developers or AI coding agents to implement modules independently.

**Decisions made / pending:** Addendum 01 incorporated into the proposed architecture; indicator and strategy libraries, Python Studio, isolated runtime, configurable profiles, factory resets, START/OFFLINE lifecycle, historical synchronization and explicitly authorized real-money trading are now foundational V1 requirements. Formal technical design and broker-specific verification remain pending.

**Next steps:** Produce TDP-001, beginning with the complete domain model, database architecture, repository implementation structure and executable interface contracts for the core trading infrastructure.
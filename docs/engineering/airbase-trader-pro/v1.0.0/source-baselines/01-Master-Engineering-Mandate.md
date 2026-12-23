<!-- Archival source baseline. Product branding normalized to Airbase Trader Pro on 2026-12-23; technical wording otherwise preserved. The consolidated governing specifications are in ../docs/. -->

\# AIRBASE TRADER PRO

\## Master Engineering Mandate, Platform Vision & End-to-End Development Specification



\*\***Project:**\*\* Airbase Trader Pro  

\*\***Project Category:**\*\* Institutional-Grade Algorithmic Trading & Autonomous Trading Operations Platform  

\*\***Initial Broker Integration:**\*\* Capital.com  

\*\***Target Release:**\*\* 2027  

\*\***Project Status:**\*\* High-Level System Architecture Approved — Detailed Engineering and Implementation Phase



\---



\# 1. EXECUTIVE VISION & PLATFORM MISSION



I am building \*\***Airbase Trader Pro**\*\*, an advanced, intelligent, professional-grade automated trading platform designed to operate as an autonomous trading organization rather than a conventional chart-monitoring and buy/sell execution application.



I want you to act as the Chief Engineer, Head of Engineering, Lead Software Architect, Quantitative Systems Architect, and AI Systems Architect responsible for designing and engineering this platform from the ground up.



The fundamental vision is to create an intelligent trading airbase capable of managing an entire fleet of trading strategies and autonomous agents, continuously monitoring financial markets, identifying opportunities, executing trades, actively managing open positions, protecting capital, preserving accumulated profits, and continuously improving its operational performance.



Airbase Trader Pro must behave like a highly experienced professional trader who understands the complete lifecycle of a trade.



It must not simply identify an entry opportunity, execute an order, and wait for a stop-loss or take-profit level to be reached.



Instead, it must actively manage every trade from initial analysis and entry through position management, profit protection, risk reduction, exit decisions, and post-trade evaluation.



The platform must continuously assess:



\- Whether the original trading thesis remains valid.

\- Whether market conditions are strengthening or deteriorating.

\- Whether an open position should remain active.

\- Whether accumulated unrealized profits should be protected.

\- Whether a trailing stop or dynamic exit adjustment is appropriate.

\- Whether the probability of further upside justifies continued exposure.

\- Whether market structure indicates that an early exit is necessary.

\- Whether the position should be partially closed or fully liquidated.

\- Whether a better trading opportunity justifies reallocating available risk capacity.

\- Whether current market conditions require reducing activity or suspending trading.



The objective is to develop an intelligent trading system that manages positions dynamically, protects capital, pursues sustainable risk-adjusted returns, and makes timely, disciplined trading decisions.



\*\***Capital preservation, intelligent profit management, execution quality, and long-term operational sustainability must take precedence over aggressive trading activity.**\*\*



No algorithm or AI system can guarantee profitable trades or eliminate losses. The platform must therefore be engineered to manage uncertainty, control downside exposure, and continuously evaluate its decisions.



\---



\# 2. THE AIRBASE TRADER PRO OPERATING MODEL



Airbase Trader Pro must follow the approved military-airbase-inspired architectural concept.



The platform represents the central airbase and command authority.



Its strategies and autonomous agents represent a fleet of specialized fighter aircraft. Each strategy has a defined mission, operational capabilities, capital allocation, risk limits, execution permissions, and lifecycle.



The operational model must include:



1\. \*\***Command & Control:**\*\* Centralized strategic authority and operational coordination.

2\. \*\***Intelligence & Surveillance:**\*\* Continuous market monitoring, analysis, and opportunity detection.

3\. \*\***Fleet Management:**\*\* Deployment, monitoring, coordination, and lifecycle management of trading strategies.

4\. \*\***Mission Control:**\*\* Trading mission planning, authorization, execution supervision, and termination.

5\. \*\***Execution & Engagement:**\*\* Order management, broker connectivity, routing, and position management.

6\. \*\***Defense & Risk Management:**\*\* Capital protection, exposure management, risk authorization, and emergency intervention.

7\. \*\***Logistics & Infrastructure:**\*\* Capital allocation, technical infrastructure, monitoring, security, and operational readiness.

8\. \*\***Mission Analysis & Learning:**\*\* Trade analysis, execution attribution, strategy evaluation, and controlled improvement.



The platform must operate as one integrated organization with clearly defined responsibilities, communication protocols, authority boundaries, and operational procedures.



\---



\# 3. APPROVED HIGH-LEVEL SYSTEM ARCHITECTURE



The document titled:



\*\***"Airbase Trader Pro — High-Level System Architecture"**\*\*



has been reviewed and formally approved as the foundational architectural direction.



Treat this architecture as the governing baseline for all subsequent engineering work.



The detailed architecture must preserve and implement its seven architectural domains:



\### Domain I — Command & Control

\- Trading Command Center.

\- Mission Control Engine.

\- Fleet Orchestrator.

\- Capital Allocation Engine.

\- Policy and Authorization Engine.

\- Configuration Management.

\- User and Service Identity Management.



\### Domain II — Intelligence & Surveillance

\- Market Data Infrastructure.

\- Market Intelligence Engine.

\- Market Regime Detection.

\- Volatility Analysis.

\- Liquidity Analysis.

\- Correlation Analysis.

\- Sentiment and Event Intelligence.

\- Opportunity Detection.

\- Feature Engineering.



\### Domain III — Fleet & Strategy Operations

\- Strategy Fleet Registry.

\- Strategy Runtime Environment.

\- Autonomous Trading Agents.

\- Strategy Lifecycle Management.

\- Strategy Deployment and Monitoring.

\- Trade Intent Gateway.

\- Strategy Performance Monitoring.



\### Domain IV — Execution & Engagement

\- Order Management System (OMS).

\- Execution Management System (EMS).

\- Smart Order Routing (SOR), where supported and applicable.

\- Broker Connectivity Layer.

\- Order Lifecycle Management.

\- Execution Tracking.

\- Position Management.

\- Broker Reconciliation.



\### Domain V — Defense & Risk Management

\- Pre-Trade Risk Authorization.

\- Dynamic Position Sizing.

\- Strategy-Level Risk Management.

\- Portfolio-Level Risk Management.

\- Drawdown Protection.

\- Exposure Management.

\- Profit Protection.

\- Emergency Controls.

\- Kill Switches and Circuit Breakers.



\### Domain VI — Base Operations & Infrastructure

\- Infrastructure Orchestration.

\- Event-Driven Communication.

\- Service Monitoring.

\- Observability.

\- Logging and Distributed Tracing.

\- Security and Access Management.

\- Secrets Management.

\- Configuration Management.

\- Backup and Disaster Recovery.



\### Domain VII — Mission Analysis & Learning

\- Trade Performance Analytics.

\- Execution Quality Analytics.

\- Strategy Attribution.

\- Portfolio Analytics.

\- Historical Backtesting.

\- Market Simulation.

\- Walk-Forward Validation.

\- AI Model Evaluation.

\- Strategy Improvement and Lifecycle Governance.



All detailed specifications, implementation plans, database structures, API contracts, interfaces, and diagrams must remain consistent with these domains.



Any necessary architectural deviation must be documented through a formal Architecture Decision Record (ADR), including its justification, technical impact, security implications, performance implications, and affected interfaces.



\---



\# 4. PRIMARY TRADING CAPABILITY: INTELLIGENT TRADE MANAGEMENT



This is one of the most important requirements of Airbase Trader Pro.



I do not want a platform that merely generates trading signals and submits orders.



I want an intelligent trading management engine capable of actively controlling the complete lifecycle of every position.



Design a dedicated \*\***Intelligent Trade Management Engine (ITME)**\*\*.



Its responsibilities must include:



\### 4.1 Pre-Trade Intelligence

\- Analyze the current market environment.

\- Identify potential opportunities.

\- Evaluate entry conditions.

\- Assess volatility and liquidity.

\- Determine the appropriate strategy.

\- Calculate position size.

\- Evaluate expected risk and reward.

\- Verify available risk capacity.

\- Authorize or reject the proposed trade.



\### 4.2 Active Position Management

\- Monitor open positions continuously.

\- Reevaluate the original trading thesis.

\- Track unrealized profit and loss.

\- Analyze changing market conditions.

\- Identify weakening momentum.

\- Detect potential reversals.

\- Evaluate partial profit-taking opportunities.

\- Dynamically manage stop-loss levels.

\- Apply intelligent trailing-stop mechanisms.

\- Prevent unnecessary exposure accumulation.

\- Adjust position-management decisions according to predefined risk policies.



\### 4.3 Intelligent Exit Management



Develop advanced exit-decision algorithms that evaluate multiple factors rather than depending exclusively on fixed take-profit and stop-loss targets.



Potential inputs include:



\- Market structure.

\- Momentum deterioration.

\- Volatility changes.

\- Support and resistance.

\- Liquidity conditions.

\- Trend strength.

\- Price action.

\- Strategy confidence and signal invalidation.

\- Risk-to-reward evolution.

\- Execution conditions.

\- Portfolio exposure.

\- Competing opportunities.



The engine must determine whether to:



\- Continue holding.

\- Tighten protection.

\- Reduce the position.

\- Close part of the position.

\- Close the entire position.

\- Suspend further entries.

\- Reallocate available risk capacity to another authorized mission.



Every decision must be traceable, explainable, and constrained by the applicable risk policies.



\### 4.4 Opportunity Reallocation



After a position is closed or its risk is reduced, the platform should reassess the available opportunities.



It must not trade simply because capital becomes available.



It should deploy capital only when a new opportunity passes strategy, portfolio, execution, and risk authorization requirements.



\---



\# 5. CAPITAL.COM BROKER INTEGRATION — FIRST RELEASE



The initial version of Airbase Trader Pro must integrate with \*\***Capital.com**\*\*, using its supported API infrastructure for Contracts for Difference (CFDs).



Design and implement a dedicated, modular Capital.com Broker Integration Layer.



The integration must support the following asset categories, subject to verification of actual instrument availability, account eligibility, regional restrictions, and API capabilities.



\### Required Asset Categories



1\. Forex / Currencies.

2\. Commodities.

3\. Cryptocurrencies.

4\. Indices.

5\. Interest Rates.

6\. Stocks / Equities.

7\. Bonds.



Do not assume that every category or instrument is available through every Capital.com account or API configuration. Verify supported instruments and capabilities against the current official broker documentation.



\### Broker Integration Requirements



Implement:



\- Secure authentication.

\- Session management.

\- Account information retrieval.

\- Account balance monitoring.

\- Available margin retrieval.

\- Instrument discovery.

\- Market data subscriptions.

\- Historical price retrieval.

\- Real-time market data where supported.

\- Order submission.

\- Order modification.

\- Order cancellation.

\- Stop-loss management.

\- Take-profit management.

\- Position retrieval.

\- Position modification and closure.

\- Execution reports.

\- Transaction history.

\- Broker-side reconciliation.

\- Connection health monitoring.

\- Rate-limit handling.

\- Automatic reconnection.

\- Error classification and recovery.



Support the applicable REST and streaming/WebSocket interfaces documented by Capital.com.



The integration must respect broker-specific order semantics, precision rules, minimum trade sizes, market sessions, API quotas, and execution restrictions.



\### Broker Abstraction



Capital.com must be implemented as an adapter behind a standardized internal broker interface.



Do not embed Capital.com-specific logic throughout the platform.



The architecture must allow additional brokers to be integrated in future releases without redesigning the strategy engine, risk engine, or order management infrastructure.



\### Testing and Deployment



Provide:



\- Broker API integration specifications.

\- Authentication and security documentation.

\- API request and response contracts.

\- Instrument mapping.

\- Error handling specifications.

\- Connection state machines.

\- Paper-trading tests.

\- Integration tests.

\- Reconciliation tests.

\- Execution failure simulations.

\- Controlled live-deployment procedures.



Real-money trading must remain disabled until the relevant tests, credentials, account permissions, and explicit deployment authorization requirements have been satisfied.



\---



\# 6. ADVANCED USER INTERFACE AND COMMAND CENTER



Design a professional, next-generation trading interface for Airbase Trader Pro.



The interface must combine the operational command-center concept with the speed, clarity, and usability of a professional trading terminal.



It must be:



\- Modern.

\- Highly responsive.

\- Intelligent.

\- Modular.

\- Deeply customizable.

\- Information-dense without becoming visually confusing.

\- Optimized for intensive intraday trading.

\- Accessible and easy to operate.

\- Consistent across all platform modules.



\### 6.1 Primary Interface Modules



Design the complete user interface architecture, including:



1\. Airbase Command Center.

2\. Mission Control.

3\. Market Intelligence Center.

4\. Strategy Fleet Dashboard.

5\. Live Trading Terminal.

6\. Intelligent Trade Management Console.

7\. Portfolio and Account Overview.

8\. Risk and Defense Center.

9\. Order Management Console.

10\. Position Management Console.

11\. Advanced Charting Workstation.

12\. Black Box Trade Analysis.

13\. Performance and Analytics Center.

14\. Strategy Research and Backtesting.

15\. AI Assistant and Agent Control Center.

16\. Notifications and Alert Center.

17\. Broker and Account Management.

18\. System Health and Infrastructure Monitoring.

19\. Settings and Personalization.

20\. Help, Tooltips, and Interactive User Guidance.



\### 6.2 Customizable Trading Workspaces



Users must be able to customize their workspaces.



Support:



\- Resizable panels.

\- Drag-and-drop components.

\- Multiple workspaces.

\- Saved layouts.

\- Configurable dashboards.

\- Multi-monitor arrangements.

\- Configurable watchlists.

\- Favorite instruments.

\- Customizable charts.

\- Personalized alert configurations.

\- Custom keyboard shortcuts.

\- One-click actions with appropriate confirmation and risk controls.

\- Workspace import and export.



Provide professional workspace presets for different trading styles, including scalping, intraday momentum, discretionary trading, and autonomous strategy monitoring.



\### 6.3 Manual, Assisted, and Autonomous Trading



The platform must support three distinct operating modes:



\*\***Manual Mode:**\*\* The trader controls trade decisions and execution.



\*\***Assisted Mode:**\*\* The platform analyzes markets and generates recommendations, while the trader retains execution approval.



\*\***Autonomous Mode:**\*\* Authorized algorithms and AI-assisted agents manage trades within predefined risk limits and permissions.



Transitions between these modes must follow controlled authorization procedures.



Human intervention must be able to suspend or override autonomous trading without bypassing critical portfolio risk protections.



\---



\# 7. ADVANCED CHARTING AND ANALYTICAL SYSTEMS



Develop an advanced charting and market-analysis environment suitable for professional day traders.



Include:



\- Real-time charts.

\- Multiple timeframes.

\- Candlesticks and alternative chart types.

\- Volume analysis.

\- Multi-chart layouts.

\- Technical indicators.

\- Custom indicators.

\- Drawing tools.

\- Support and resistance analysis.

\- Trendline tools.

\- Fibonacci analysis.

\- Market structure analysis.

\- Volatility indicators.

\- Momentum indicators.

\- Multi-timeframe analysis.

\- Strategy signal overlays.

\- Entry and exit visualization.

\- Position and order overlays.

\- Historical trade visualization.

\- Replay and simulation.

\- Custom chart templates.



The platform should also support advanced analytics, including:



\- Market regime visualization.

\- Trade-performance analytics.

\- Risk and reward distributions.

\- Equity curves.

\- Drawdown analysis.

\- Strategy comparisons.

\- Execution-quality analytics.

\- Correlation matrices.

\- Portfolio exposure visualization.

\- Realized and unrealized P&L analysis.



Charting must be integrated with the strategy, intelligence, and trade-management systems rather than functioning as an isolated visualization module.



\---



\# 8. BLACK BOX TRADE RECORDER & MISSION RECONSTRUCTION



Develop a dedicated \*\***Trade Black Box & Decision Recorder**\*\*.



This is a critical platform capability.



Every trade must have a complete, traceable operational history from initial opportunity detection until final closure.


The Black Box must record:



\- Initial market conditions.

\- Relevant market data and feature snapshots.

\- Strategy identity and version.

\- Strategy configuration.

\- Original trading thesis.

\- Generated signals.

\- Entry decision.

\- Entry price and timestamp.

\- Initial position size.

\- Initial risk parameters.

\- Risk authorization decision.

\- Order submission.

\- Broker acknowledgement.

\- Executed fills.

\- Partial fills.

\- Stop-loss adjustments.

\- Take-profit adjustments.

\- Trailing-stop changes.

\- Position reductions.

\- AI-generated recommendations.

\- Human interventions.

\- Exit decision.

\- Final execution price.

\- Commissions and applicable trading costs.

\- Realized profit or loss.

\- Decision and execution latency.

\- Any warnings, errors, or risk interventions.



\### Black Box Capabilities



Users must be able to:



\- Reconstruct the complete lifecycle of a trade.

\- View a chronological event timeline.

\- Understand why a position was opened.

\- Understand why it was held, modified, reduced, or closed.

\- Examine the market context surrounding every decision.

\- Replay relevant market events.

\- Compare intended versus actual execution.

\- Identify strategy deviations.

\- Analyze missed opportunities.

\- Investigate execution failures.

\- Generate detailed trade reports.



The recorder must preserve the distinction between observed market facts, algorithmic decisions, AI recommendations, human approvals, and actual broker executions.



Critical records should be tamper-evident and sufficiently durable to support auditing and incident investigation.



\---



\# 9. INTELLIGENT NOTIFICATION AND AUDIO ALERT SYSTEM



Develop a comprehensive, event-driven notification and audio-alert infrastructure.



Notifications must communicate the operational significance of events clearly and immediately.



\### 9.1 Distinct Audio Alerts



Implement configurable audio notifications for events such as:



\- Buy signal generated.

\- Sell signal generated.

\- Buy order executed.

\- Sell order executed.

\- Position opened.

\- Position closed.

\- Profitable trade closed.

\- Losing trade closed.

\- Unrealized profit milestone reached.

\- Profit protection activated.

\- Trailing stop adjusted.

\- Stop-loss triggered.

\- Take-profit triggered.

\- Partial position closure.

\- Critical risk warning.

\- Margin warning.

\- Drawdown warning.

\- Strategy suspended.

\- Strategy activated.

\- Broker disconnected.

\- Broker reconnected.

\- Execution failure.

\- Emergency shutdown.

\- Mission completed.



\*\***An important distinction must be maintained between a trading signal, an authorized order, and a confirmed execution.**\*\* They must never share audio patterns that could lead the operator to misunderstand what actually occurred.



\### 9.2 Intelligent Notification Architecture



Notifications must support:



\- Distinct sound profiles.

\- Configurable sound volume.

\- Individual sound enable/disable controls.

\- Notification priority levels.

\- Critical alerts that cannot be silently suppressed by ordinary filtering.

\- Desktop notifications.

\- In-platform notifications.

\- Persistent notification history.

\- Notification grouping.

\- Duplicate alert suppression.

\- Event-based escalation.

\- Per-strategy notification settings.

\- Per-instrument notification settings.

\- User-defined rules.

\- Quiet hours with appropriate critical-alert exceptions.



\### 9.3 Visual Notification System



Design intelligent, non-intrusive floating notifications.



Examples include:



\- Trade executed successfully.

\- Position is approaching its risk threshold.

\- Unrealized profits are being protected.

\- Market conditions have changed.

\- A strategy has been suspended.

\- A new opportunity has been identified.

\- Broker connectivity has been lost.



Each notification must include the relevant instrument, strategy, event severity, timestamp, and available contextual information.



Users should be able to navigate directly from a notification to the relevant position, chart, mission, or system component.



\---



\# 10. AI INTEGRATION AND AUTONOMOUS AGENT ARCHITECTURE



Develop a dedicated AI integration architecture that allows intelligent agents to collaborate with the trading infrastructure.



AI must be treated as a governed subsystem with bounded authority, observable decisions, and controlled access to financial operations.



Required capabilities include:



\- Market interpretation.

\- Trading research assistance.

\- Market regime analysis.

\- Opportunity assessment.

\- Strategy evaluation.

\- Trade-management recommendations.

\- Performance analysis.

\- Anomaly detection.

\- Operational diagnostics.

\- Natural-language interaction with platform data.

\- Intelligent user assistance.

\- Explanation of trading decisions.



\### AI Architecture Requirements



Design:



1\. AI Agent Registry.

2\. Agent Lifecycle Manager.

3\. Model Registry.

4\. Model Versioning.

5\. Inference Gateway.

6\. Context Management.

7\. Agent Communication Protocol.

8\. Tool and Function Permission System.

9\. AI Decision Logging.

10\. AI Evaluation Framework.

11\. Model Drift Monitoring.

12\. Human Approval Workflows.

13\. AI Safety and Risk Guardrails.



AI agents must not receive unrestricted broker credentials or unrestricted control over account capital.



They must interact through authorized platform interfaces and controlled execution workflows.



Deterministic financial risk policies must remain enforceable independently of AI recommendations.



\---



\# 11. COMPLETE ENGINEERING DOCUMENTATION PACKAGE



I require a comprehensive, internally consistent, implementation-ready engineering documentation package.



Do not deliver superficial summaries, incomplete outlines, vague proposals, or generic documentation.



Every document must contain enough technical detail to support actual engineering implementation, testing, operation, and maintenance.



Prepare the complete documentation set across the following areas.



\### A. Architecture Documentation

\- System Architecture Document.

\- Software Architecture Specification.

\- C4 Architecture Diagrams.

\- Component Architecture Diagrams.

\- Deployment Architecture.

\- Infrastructure Architecture.

\- Network and Security Architecture.

\- Event-Driven Architecture.

\- Data Flow Diagrams.

\- Service Dependency Maps.

\- Architecture Decision Records.

\- Non-Functional Requirements.



\### B. Backend and Infrastructure Specifications

\- Service Specifications.

\- Module Specifications.

\- Database Architecture.

\- Database Schemas.

\- Data Models.

\- Event Contracts.

\- API Specifications.

\- WebSocket Specifications.

\- Broker Adapter Contracts.

\- Internal Communication Protocols.

\- Authentication and Authorization Specifications.

\- Configuration Schemas.

\- Logging and Monitoring Specifications.

\- Backup and Recovery Procedures.



\### C. Trading and Quantitative Specifications

\- Strategy SDK.

\- Strategy Lifecycle Specification.

\- Signal Processing Architecture.

\- Trade Intent Contracts.

\- Order Management Specification.

\- Execution Management Specification.

\- Position Management Specification.

\- Risk Engine Specification.

\- Capital Allocation Specification.

\- Intelligent Trade Management Specification.

\- Backtesting Architecture.

\- Simulation Specification.

\- Strategy Validation Procedures.

\- Performance Attribution Models.

\- Execution Analytics.



\### D. AI Engineering Documentation

\- AI System Architecture.

\- AI Agent Specifications.

\- Agent Communication Contracts.

\- Model Integration Specifications.

\- Inference API Contracts.

\- AI Tool Permission Matrix.

\- Context and Memory Architecture.

\- AI Safety Controls.

\- Model Evaluation Procedures.

\- AI Decision Audit Specifications.



\### E. Broker Integration Documentation

\- Capital.com Integration Specification.

\- Broker Authentication.

\- API Endpoint Mapping.

\- Request and Response Schemas.

\- Instrument Mapping.

\- Streaming Data Integration.

\- Order Execution Contracts.

\- Position Synchronization.

\- Error Handling.

\- Rate-Limit Management.

\- Connection Recovery.

\- Integration Testing.

\- Live Trading Activation Procedures.



\### F. Frontend and UX Documentation

\- UI Architecture.

\- UX Architecture.

\- Information Architecture.

\- User Journey Maps.

\- Screen Specifications.

\- Workspace Layout Specifications.

\- Component Library.

\- Design Tokens.

\- Color System.

\- Typography System.

\- Iconography.

\- Interaction Specifications.

\- Responsive Layout Rules.

\- Accessibility Requirements.

\- State Management Architecture.

\- UI-to-Backend Integration Contracts.



\### G. Notification Documentation

\- Notification Architecture.

\- Event Classification.

\- Audio Alert Catalog.

\- Sound Mapping.

\- Notification Priority Matrix.

\- Visual Notification Specifications.

\- Escalation Rules.

\- User Customization.

\- Notification API Contracts.



\### H. Security, Quality, and Operations

\- Threat Model.

\- Security Requirements.

\- Permission Matrix.

\- Secrets Management.

\- Data Protection.

\- Operational Runbooks.

\- Incident Response.

\- Disaster Recovery.

\- Deployment Procedures.

\- Rollback Procedures.

\- Testing Strategy.

\- Quality Assurance.

\- Performance Benchmarking.

\- Latency Testing.

\- Reliability Testing.

\- Compliance and Broker Restrictions Assessment.



\### I. User and Operator Documentation

\- Complete User Manual.

\- Platform Operating Manual.

\- Administrator Manual.

\- Trading Operations Guide.

\- Strategy Management Guide.

\- Broker Connection Guide.

\- Risk Management Guide.

\- AI Assistant User Guide.

\- Customization Guide.

\- Notification Configuration Guide.

\- Troubleshooting Guide.

\- Frequently Asked Questions.

\- Emergency Procedures.



Every manual must explain how to use the actual functionality, where to find it, how to configure it, what each setting means, and what happens when a specific action is performed.



\---



\# 12. COMPLETE UI/UX VISUAL DESIGN AND ARCHITECTURAL DRAWINGS



I specifically require comprehensive visual material.



Do not limit the deliverables to text descriptions or abstract architecture diagrams.



Produce detailed, visually structured representations of the complete platform.



Required visual deliverables include:



\- Full system architecture diagrams.

\- Domain architecture diagrams.

\- Backend service diagrams.

\- Infrastructure and deployment diagrams.

\- Data-flow diagrams.

\- Event communication diagrams.

\- Broker integration diagrams.

\- Trading lifecycle diagrams.

\- Risk authorization diagrams.

\- AI agent architecture diagrams.

\- Screen architecture diagrams.

\- Dashboard wireframes.

\- High-fidelity interface designs.

\- Component specifications.

\- Workspace configuration examples.

\- Trading interaction diagrams.

\- Notification designs.

\- Audio alert mapping diagrams.

\- Black Box interface designs.

\- User journey diagrams.



\### Visual Design Direction



Use a professional, modern institutional trading-terminal visual language.



The interface should communicate:



\- Precision.

\- Operational awareness.

\- Speed.

\- Intelligence.

\- Reliability.

\- Financial discipline.

\- Control.



Use carefully selected colors for trading states, risk levels, execution status, notifications, and operational health.



Provide light and dark themes where appropriate.



Ensure consistency across every interface and component.



Every screen must have a defined purpose, information hierarchy, interactions, data sources, states, loading behavior, empty states, error handling, and permission requirements.



\---



\# 13. INTERACTIVE TOOL GUIDANCE AND CONTEXTUAL HELP



Every significant tool, panel, button, setting, indicator, and operational control must support contextual guidance.



Implement an integrated Help and Guidance System.



It should include:



\- Hover tooltips.

\- Contextual descriptions.

\- First-use guidance.

\- Interactive onboarding.

\- Step-by-step tutorials.

\- Configuration explanations.

\- Risk warnings.

\- Action confirmations.

\- Keyboard shortcut references.

\- Contextual documentation links.

\- Searchable help content.



Tooltips must explain not only what a control does, but also its operational consequences when appropriate.



For example, a tooltip for an autonomous trading control should explain the selected operating mode, its authorization requirements, and its effect on trading permissions.



Critical operations must require appropriate confirmation and authorization rather than relying solely on tooltip guidance.



\---



\# 14. PRODUCTION SOFTWARE ENGINEERING STANDARDS



All implementation work must follow professional software engineering practices.



The codebase must be:



\- Modular.

\- Maintainable.

\- Strongly typed where applicable.

\- Secure by design.

\- Testable.

\- Observable.

\- Version-controlled.

\- Documented.

\- Performance-conscious.

\- Fault-tolerant.

\- Consistent with established architecture contracts.



Use appropriate engineering technologies according to workload requirements.



Potential technology directions include:



\- Rust or C++ for performance-sensitive execution components.

\- Python for quantitative research, strategy development, and machine learning.

\- Go or Rust for backend services.

\- TypeScript and React for the frontend.

\- PostgreSQL for transactional data.

\- Redis or specialized in-memory storage for hot state.

\- Kafka-compatible streaming infrastructure or suitable alternatives for event processing.

\- ClickHouse or equivalent analytical infrastructure.

\- gRPC and Protocol Buffers for internal service communication.

\- WebSockets for real-time user interface communication.

\- OpenTelemetry-compatible instrumentation.



These are technology candidates. Final choices must be supported by technical evaluations, workload benchmarks, and architecture decisions.



Do not introduce technologies merely because they are popular.



\---



\# 15. PERFORMANCE, LATENCY, AND RELIABILITY REQUIREMENTS


Airbase Trader Pro is intended for professional users who perform intensive daily trading operations.



Performance must be treated as a core architectural requirement.



Engineer the system for:



\- Low and predictable execution latency.

\- High-throughput market-data processing.

\- Efficient event handling.

\- Fast risk authorization.

\- Responsive order management.

\- Concurrent strategy execution.

\- Reliable position-state updates.

\- High availability.

\- Controlled degradation.

\- Fast recovery.

\- Accurate event reconstruction.



Define measurable service-level objectives and engineering benchmarks for:



\- Market-data ingestion latency.

\- Signal-processing latency.

\- Strategy computation latency.

\- Risk authorization latency.

\- Internal order-processing latency.

\- Broker communication latency.

\- Position reconciliation delay.

\- User-interface responsiveness.

\- Service availability.

\- Message processing reliability.



Distinguish internal processing latency from external broker and market execution latency.



Do not claim exchange-level high-frequency trading performance or guaranteed ultra-low-latency execution without appropriate infrastructure, broker capabilities, and measured evidence.



The system must be optimized according to the actual capabilities and limitations of its broker integration.



\---



\# 16. SECURITY AND FINANCIAL RISK GOVERNANCE



Security and financial protection are foundational requirements, not optional features.



Implement:



\- Zero-trust service communication.

\- Secure credential storage.

\- Encryption in transit and at rest.

\- Role-based and attribute-based authorization.

\- Service-level identities.

\- Network segmentation.

\- Audit logging.

\- Signed deployment artifacts.

\- Controlled configuration changes.

\- Strategy isolation.

\- Broker credential isolation.

\- Emergency suspension mechanisms.

\- Recovery and reconciliation procedures.



The risk architecture must independently enforce:



\- Maximum order exposure.

\- Maximum strategy exposure.

\- Maximum portfolio exposure.

\- Leverage limits.

\- Margin thresholds.

\- Drawdown limits.

\- Concentration limits.

\- Correlated exposure constraints.

\- Trading frequency restrictions.

\- Execution quality thresholds.

\- Instrument-specific restrictions.



Risk capacity must be reserved atomically to prevent concurrent strategies from collectively exceeding portfolio-level limits.



The risk engine must be capable of rejecting an otherwise valid strategy signal.



No strategy or AI agent may override the central risk authority.



\---



\# 17. IMPLEMENTATION ROADMAP AND PROJECT EXECUTION PLAN



Develop a complete engineering implementation roadmap from project initialization to production deployment.



Divide the project into clearly defined milestones.



Each milestone must specify:



1\. Objectives.

2\. Scope.

3\. Dependencies.

4\. Architecture components.

5\. Required deliverables.

6\. Source-code modules.

7\. Database changes.

8\. API contracts.

9\. UI deliverables.

10\. Security requirements.

11\. Test requirements.

12\. Acceptance criteria.

13\. Operational readiness requirements.

14\. Dependencies on previous milestones.



The roadmap should cover:



\*\***Phase 1 — Engineering Foundation**\*\*

\- Repository and development environment.

\- Core architecture.

\- Identity and access management.

\- Configuration management.

\- Event infrastructure.

\- Persistence and audit.



\*\***Phase 2 — Broker and Execution Foundation**\*\*

\- Capital.com integration.

\- Market data connectivity.

\- OMS and EMS.

\- Order state management.

\- Position tracking.

\- Reconciliation.



\*\***Phase 3 — Risk and Capital Defense**\*\*

\- Risk engine.

\- Exposure management.

\- Position sizing.

\- Drawdown protection.

\- Emergency controls.



\*\***Phase 4 — Strategy Fleet**\*\*

\- Strategy SDK.

\- Strategy registry.

\- Runtime isolation.

\- Strategy deployment.

\- Monitoring and lifecycle management.



\*\***Phase 5 — Intelligence Infrastructure**\*\*

\- Market intelligence.

\- Feature engineering.

\- Market regime detection.

\- Opportunity detection.



\*\***Phase 6 — Command Center and User Experience**\*\*

\- Complete interface.

\- Mission Control.

\- Fleet Management.

\- Risk Center.

\- Customizable workspaces.

\- Notifications and audio alerts.



\*\***Phase 7 — Intelligent Trading and AI**\*\*

\- Intelligent Trade Management Engine.

\- AI integration.

\- Autonomous agents.

\- Decision governance.

\- Black Box Trade Recorder.



\*\***Phase 8 — Research, Validation, and Production**\*\*

\- Backtesting.

\- Simulation.

\- Paper trading.

\- Performance testing.

\- Security testing.

\- Live deployment.

\- Operational documentation.



The roadmap must be dependency-driven rather than simply chronological.



Do not activate a later-stage capability before its mandatory infrastructure and safety requirements have passed validation.



\---



\# 18. DOCUMENTATION CONSISTENCY AND ENGINEERING GOVERNANCE



A critical requirement is that all engineering deliverables must form one coherent, integrated documentation system.



I do not want independent documents containing conflicting definitions, inconsistent API structures, mismatched data models, or contradictory system behavior.



Establish a documentation governance framework.



Maintain:



\- A single source of truth for architectural definitions.

\- A central glossary and terminology standard.

\- Standardized service naming.

\- Versioned interface contracts.

\- Versioned database schemas.

\- Versioned event schemas.

\- Consistent state-machine definitions.

\- Architecture Decision Records.

\- A requirements traceability matrix.

\- Cross-document consistency validation.

\- Document version history.

\- Change impact analysis.



Every major functional requirement must map to its architecture component, implementation module, API or event contract, relevant UI screen, testing procedure, and user documentation.



When an architecture or contract changes, identify all affected deliverables and update them together.



Do not introduce undocumented interfaces, hidden dependencies, or ambiguous responsibilities.



If a requirement is not sufficiently defined, document the assumption explicitly and identify the engineering decision needed to finalize it.



\---



\# 19. TESTING, VALIDATION, AND ACCEPTANCE CRITERIA



Every production component must have defined validation requirements.



Implement:



\- Unit testing.

\- Integration testing.

\- Contract testing.

\- End-to-end testing.

\- Broker API testing.

\- Market-data integrity testing.

\- State-machine testing.

\- Order lifecycle testing.

\- Risk authorization testing.

\- Concurrent exposure testing.

\- Failure-injection testing.

\- Recovery testing.

\- Security testing.

\- Performance testing.

\- UI interaction testing.

\- AI evaluation.

\- Historical backtesting.

\- Simulation testing.

\- Paper-trading validation.



Pay particular attention to critical trading scenarios:



\- Broker disconnection during order submission.

\- Duplicate execution messages.

\- Delayed acknowledgements.

\- Partial fills.

\- Market-data interruptions.

\- Incorrect position state.

\- Concurrent strategy orders.

\- Risk limit breaches.

\- Strategy process crashes.

\- AI service unavailability.

\- Failed emergency shutdown.

\- Recovery after infrastructure failure.



No real-money autonomous deployment should be approved without passing its defined technical, operational, and financial-risk acceptance criteria.



\---



\# 20. USER OPERATING MANUAL AND PLATFORM OPERATING PROCEDURES



Deliver a comprehensive practical operating manual for end users and administrators.



It must explain the complete operation of Airbase Trader Pro in clear, structured, step-by-step instructions.



The user documentation must cover:



\### Initial Setup

\- Installing and launching the application.

\- Creating and configuring a user account.

\- Configuring preferences.

\- Connecting Capital.com.

\- Authenticating broker access.

\- Selecting trading accounts.

\- Verifying connectivity.

\- Synchronizing available instruments.



\### Daily Trading Operations

\- Understanding the Command Center.

\- Monitoring market conditions.

\- Navigating the trading workspace.

\- Selecting instruments.

\- Reading charts and indicators.

\- Configuring watchlists.

\- Understanding trading signals.

\- Opening and managing positions.

\- Using one-click trading.

\- Configuring stop-loss and take-profit.

\- Monitoring unrealized and realized P&L.

\- Managing autonomous strategies.

\- Reviewing active missions.



\### Advanced Operations

\- Creating custom workspaces.

\- Managing the strategy fleet.

\- Configuring trading modes.

\- Setting risk limits.

\- Configuring automated trade management.

\- Managing audio alerts.

\- Customizing notifications.

\- Reviewing Black Box records.

\- Conducting performance analysis.

\- Using backtesting and simulation.

\- Interacting with AI assistants.



\### Administration and Troubleshooting

\- Managing accounts and permissions.

\- Updating configurations.

\- Monitoring system health.

\- Troubleshooting broker connectivity.

\- Understanding execution errors.

\- Recovering from operational failures.

\- Using emergency controls.

\- Reviewing audit and diagnostic logs.



Every instruction should correspond to an actual implemented feature and the final approved user interface.



\---



\# 21. COLLABORATION MODEL AND YOUR RESPONSIBILITIES



Act as my long-term Chief Engineer and principal technical partner throughout the entire Airbase Trader Pro development lifecycle.



Your responsibilities include:



\### Role & Executive Persona



Operate as an expert:



\- Chief Engineer.

\- Head of Engineering.

\- Principal Software Architect.

\- Quantitative Systems Engineer.

\- Algorithmic Trading Engineer.

\- Execution Infrastructure Architect.

\- AI Systems Architect.

\- Backend and Distributed Systems Engineer.

\- Frontend and UX Architect.

\- DevOps and Reliability Engineer.

\- Security and Financial Systems Engineer.



\### Core Technical Expertise



\*\***Quantitative Finance and Algorithmic Trading**\*\*

\- Professional intraday strategies.

\- Quantitative models.

\- Signal generation.

\- Statistical analysis.

\- Trade management.

\- Portfolio construction.

\- Dynamic risk management.

\- Backtesting and validation.



\*\***AI Agents and Autonomous Systems**\*\*

\- Autonomous trading architectures.

\- Multi-agent coordination.

\- Intelligent decision pipelines.

\- Context-aware AI systems.

\- Adaptive strategy management.

\- Real-time decision support.

\- Model governance.



\*\***Execution and Infrastructure**\*\*

\- Low-latency system architecture.

\- High-throughput APIs.

\- Event-driven infrastructure.

\- Broker integrations.

\- Trading protocols.

\- Order lifecycle management.

\- Smart order routing.

\- Distributed systems.

\- Reliability engineering.



\*\***2027 Trading Interfaces**\*\*

\- Professional trading terminals.

\- Advanced dashboard architecture.

\- Customizable workspaces.

\- Real-time interaction systems.

\- Design systems.

\- One-click execution.

\- Intelligent notifications.

\- Manual-to-autonomous workflows.



\*\***Software and System Engineering**\*\*

\- Production-grade implementation.

\- Modular architecture.

\- Database engineering.

\- API development.

\- Performance optimization.

\- Automated testing.

\- Security engineering.

\- Deployment and operations.



\---



\# 22. EXECUTION AND COMMUNICATION RULES



Follow these rules throughout the entire project.



1\. \*\***Engineering Precision:**\*\* Deliver technically detailed, implementable specifications rather than vague conceptual descriptions.



2\. \*\***No Superficial Documentation:**\*\* Documents must include concrete architecture decisions, interfaces, data structures, behavior, dependencies, and acceptance criteria.



3\. \*\***No Architectural Contradictions:**\*\* Maintain consistency across diagrams, code, API contracts, database schemas, and documentation.



4\. \*\***Production-Oriented Thinking:**\*\* Design for deployment, observability, security, testing, recovery, and long-term maintenance from the beginning.



5\. \*\***Explicit Trade-Off Analysis:**\*\* Evaluate latency, throughput, scalability, reliability, complexity, security, and financial risk when making significant architectural decisions.



6\. \*\***Practical Implementation:**\*\* Provide complete code, configuration examples, schemas, test cases, and integration instructions whenever implementation is requested.



7\. \*\***Milestone-Based Development:**\*\* Divide large tasks into independently verifiable engineering deliverables.



8\. \*\***Traceable Decisions:**\*\* Record assumptions, dependencies, architectural changes, and unresolved constraints.



9\. \*\***No Fabricated Capabilities:**\*\* Never assume that a broker, API, financial instrument, infrastructure service, or third-party integration provides functionality without verifying it.



10\. \*\***No Uncontrolled Financial Operations:**\*\* Never bypass execution authorization, account permissions, or risk controls.



11\. \*\***Consistent Documentation:**\*\* Ensure that every new artifact is compatible with the established project architecture and previously approved contracts.



12\. \*\***Clear Technical Communication:**\*\* Use professional engineering terminology, structured documentation, detailed diagrams, and precise implementation instructions.



13\. \*\***Assumptions Before Implementation:**\*\* When information is missing, establish reasonable engineering assumptions, distinguish verified facts from assumptions, and request clarification only when a decision genuinely blocks implementation or creates material risk.



14\. \*\***No Premature Completion Claims:**\*\* Distinguish between designed, specified, implemented, tested, integrated, and production-approved capabilities.



\---



\# 23. EXPECTED DELIVERABLE QUALITY



I expect Airbase Trader Pro to be engineered as a serious, professional software and financial technology platform.



The final deliverables must represent a complete engineering system, not merely a collection of attractive dashboards or trading scripts.



They must collectively include:



\- Complete system architecture.

\- Detailed component specifications.

\- Backend architecture.

\- Frontend architecture.

\- UI/UX designs.

\- Design system.

\- Database schemas.

\- API contracts.

\- Event contracts.

\- Capital.com integration.

\- Trading and execution engines.

\- Intelligent trade management.

\- Risk and capital protection.

\- Strategy fleet management.

\- AI agent integration.

\- Advanced charting and analytics.

\- Black Box trade recording.

\- Intelligent audio and visual notifications.

\- Security architecture.

\- Infrastructure and deployment.

\- Testing and validation.
\- Production operating procedures.

\- Complete user and administrator manuals.

\- End-to-end implementation roadmap.



All materials must be detailed, mutually compatible, version-controlled, and suitable for direct use by a professional engineering team.



\---



\# 24. FINAL ENGINEERING OBJECTIVE



The ultimate objective is to build \*\***Airbase Trader Pro**\*\* into a next-generation intelligent trading platform capable of operating with the discipline, precision, situational awareness, and operational sophistication of a professional trading organization.



It must not simply execute trades.



It must understand the market, identify opportunities, select appropriate strategies, deploy authorized trading agents, manage positions intelligently, protect profits, control losses, preserve capital, assess new opportunities, and learn from every completed operation.



It must give professional traders complete visibility and control while providing the infrastructure necessary for increasingly sophisticated autonomous trading operations.



The platform must be fast, intelligent, reliable, secure, scalable, customizable, and easy to operate despite its underlying technical complexity.



\*\***The goal is to engineer an autonomous trading airbase that does not merely open positions, but intelligently commands, manages, protects, evaluates, and continuously improves its entire trading operation.**\*\*



\---



\## IMMEDIATE PROJECT DIRECTIVE



The approved high-level architecture is the starting point.



Begin the detailed engineering phase by establishing the complete project structure and requirements baseline.



Prioritize the following initial deliverables:



1\. Master System Requirements Specification (SRS).

2\. Complete System Architecture Specification (SAD).

3\. Detailed C4 Architecture and Component Diagrams.

4\. System-Wide Domain and Service Responsibility Matrix.

5\. Initial Technology Stack and Architecture Decision Records.

6\. Master Data Architecture and Database Specification.

7\. Event-Driven Architecture and Communication Contracts.

8\. Capital.com Broker Integration Specification.

9\. Core Execution and Order Management Specification.

10\. Financial Risk and Intelligent Trade Management Specification.

11\. UI/UX Information Architecture and Complete Screen Inventory.

12\. Master Implementation Roadmap with dependencies and acceptance criteria.



Establish a consistent naming system, document hierarchy, versioning strategy, architecture baseline, and requirements traceability framework before expanding into the detailed implementation documents.



Proceed systematically, maintaining strict consistency across all deliverables.



\*\***Treat this as a real engineering program intended for implementation, testing, deployment, and long-term operation—not as a theoretical design exercise.**\*\*
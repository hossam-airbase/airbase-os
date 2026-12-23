# 01 — Workspace-First UX Architecture

## Design thesis
Airbase is a trading environment, not a set of unrelated dashboards. Its primary interaction model is a configurable workspace: persistent application shell, dominant task surface and context-sensitive supporting panels.

The principal market workflow is: select instrument → inspect chart and market context → analyze → evaluate risk → create order proposal → review → monitor broker-confirmed order/position state. Intelligence, strategy, risk, mission, portfolio, broker and administration capabilities fit this model without forcing every task into a chart screen.

## Rejected model
- Fixed expanded sidebar exposing every destination.
- KPI-card dashboard as the default trading surface.
- One static page per function with generic buttons for secondary actions.
- Decorative popups unrelated to user intent.
- Chart treated as one card among many.

## Adopted model
- Workspace-first navigation with role/task presets.
- Chart-first market workstation and terminal-oriented execution views.
- Compact global navigation and command search.
- Contextual right-side widget rail and switchable panel host.
- Resizable bottom account/trading terminal.
- Purposeful dropdowns, popovers, context menus, drawers, inspectors and modal dialogs.
- Explicit provenance and state for all market/account/risk/broker values.

## Global shell
**Header:** product mark, workspace selector, global search/command entry, market-data/service connection, broker/account context, environment, operating mode, notifications and emergency controls.

Keep these dimensions independent:
- Environment: DEMO or LIVE.
- Operating mode: Observe, Assisted or Autonomous.
- Account: explicitly selected broker account.
- Connection: application-service and broker-session health.
- Authorization: whether account policy and current mode permit an action.

**Navigation rail:** compact icon rail with tooltips, selected state and grouped flyouts/drawers. Do not permanently expose every subfunction.

**Workspace selector:** recent, pinned and saved layouts. Initial presets: Market Desk, Execution Desk, Research Lab, Strategy Studio, Risk & Portfolio, Mission Control, Broker & Platform Control.

## Market workstation composition
- Central chart canvas is the dominant work surface.
- Top chart toolbar: symbol, timeframe, chart type, indicators, drawing tools, compare, layout and settings.
- Left chart tool rail: cursor, trend, horizontal/vertical levels, Fibonacci, measurement, annotation and object manager.
- Right widget host: Watchlist, Instrument Details, Depth of Market, News, Alerts, Object Tree and Risk Inspector.
- Bottom terminal: Positions, Orders, History, Transactions, Account and Activity.
- Panels can collapse, resize, pin, float where supported, restore defaults and persist per workspace.
- Chart annotations for working orders, fills, position average, stop-loss and take-profit must be distinct and traceable to authoritative state.

## State and provenance
Every live datum exposes source, timestamp, freshness and status. Stale, delayed, missing, simulated and broker-confirmed states must not share the same visual treatment. Reconnecting or unknown state must never be styled as healthy.

## Technology neutrality
This specification defines behavior and contracts, not a mandated frontend language. Implementations must preserve semantic component roles, state transitions, keyboard behavior, accessibility, responsive rules and safety invariants across frameworks.

# 15. Command Workstation and User Experience

## 15.1 Four operational hubs

The cockpit navigation uses the four-hub plan from the Full-System Development Plan. The four hubs are a user experience abstraction over the seven technical domains.

### Airbase Command

- Global top command bar with platform lifecycle, trading mode, broker environment, selected account and unmistakable LIVE warning.
- Account equity, balance, available/free margin, used margin, open positions and working orders.
- Strategy mission queue, mission status, ITME position cards and active alerts.
- Workspace presets and quick navigation.
- Global kill switch always reachable, with confirm and incident-state feedback.

### Airbase Intelligence

- Market watchlist, instrument search and canonical instrument identity.
- Live quote with freshness state, bid/ask, spread and feed health.
- Regime, volatility, liquidity, correlation and macro/event risk views.
- Multi-chart workstation with 1x1, 2x1 and 2x2 layouts, custom timeframes, indicators and synchronized cursors where supported.
- Persistent drawings: trendlines, horizontal levels, Fibonacci retracements and risk/reward overlays.
- Workspace JSON import/export with schema validation.
- AI-generated narrative clearly labelled and linked to source evidence.

### Airbase Fleet

- Strategy and indicator library.
- Quantitative Studio (editor, validation, backtests, simulation and paper evidence).
- Strategy lifecycle board, version hashes, dependencies and promotion gates.
- Strategy agent/fleet health, resource use, error and circuit breaker controls.
- Performance attribution by strategy, instrument, regime and session.

### Airbase Defense

- Four-level risk authority and headroom visualization.
- Atomic reservation ledger and risk decision reasons.
- OMS/EMS order state, broker connection and reconciliation resolver.
- Broker DEMO/LIVE credential connector, selected account, verification and authorization workflow.
- ITME management console and Black Box reconstruction explorer.
- Global/per-strategy kill switches, alerting, operational health and incident history.
- Engineering documentation/operator manual workbench.

## 15.2 Top command bar must separate three statuses

Show three independent elements:

1. Platform lifecycle (`OFFLINE`, `STARTING`, `READY`, `MANAGING`, `TRADING`, `DEGRADED`, etc.).
2. Trading mode (`SURVEILLANCE`, `SIMULATION`, `PAPER_OPERATIONS`, `ASSISTED`, `AUTONOMOUS`).
3. Broker environment/account (`DISCONNECTED`, `DEMO`, `LIVE`) plus authorization status (`NOT_AUTHORIZED`, `AUTHORIZED`, `EXPIRED`, `REVOKED`).

Never display only “LIVE” without the selected account/environment, permission and trading-mode context.

## 15.3 Live-state visual language

Use semantic, consistent color: neutral surfaces; cyan for active telemetry; green only for broker-confirmed success; amber for stale/advisory/degraded; red for risk block/kill/emergency; LIVE status should be high-contrast and text-labelled. Do not communicate critical state using color alone; pair icon/text and accessible contrast. Avoid decorative blinking indicators.

## 15.4 Numeric display discipline

Use monospaced/tabular numerals for prices, ticks, size, margin, latency and P&L. Show currency and units. Distinguish quote bid/ask, mid, fill, unrealized and realized P&L. Every financial quantity should expose freshness/as-of context. Avoid animated jitter that hides precision.

## 15.5 Position cards and actions

Each open-position card shows instrument, side, broker-confirmed size, average entry, current bid/ask, unrealized P&L, margin, stop/target, protection status, strategy/mission, ITME state, health/risk indicators and last broker sync. Actions (HOLD, LOCK_BREAKEVEN, TRAIL_STOP, PARTIAL_SECURE, EXIT_PROTECT_GAINS) are visible as status/decision labels; user actions require explicit confirmation and current server-side validation.

Do not make “protected” green unless broker confirmation proves the protection is accepted and still attached. Distinguish `REQUESTED`, `PENDING`, `BROKER_CONFIRMED`, `REJECTED`, `UNKNOWN`.

## 15.6 Notification and audio system

Separate notification categories:

- signal/opportunity generated;
- trade intent blocked/approved;
- order submitted/acknowledged/rejected;
- fill/partial fill/cancel/close confirmed;
- position opened/closed and ITME protective adjustment;
- broker disconnect/session expiry;
- stale/missing market data;
- risk threshold/circuit breaker/kill switch;
- system degraded/recovery/backup failure.

Audio alerts distinguish **signal generated**, **order accepted**, and **execution confirmed**. Sound is an attention aid, not execution evidence. Every notification has severity, timestamp, source, correlation/mission reference, acknowledgement policy and deduplication key. Provide mute schedules and user preference without suppressing critical security/risk alerts.

## 15.7 Guided onboarding and contextual help

Tooltips explain risk calculations, regime states, order lifecycle, stop constraints, promotion gates and LIVE warnings. Guided onboarding leads through account connection, DEMO selection, instrument discovery, market data validation, workspace configuration and demo-only run. It must not ask for live permission as part of ordinary onboarding.

## 15.8 Accessibility and resilience

Keyboard navigation, screen-reader labels, high contrast, focus states, responsive workspace layout and reduced-motion setting. Streaming UI must degrade gracefully to polling/read snapshots and show last-update age. A disconnected UI never implies that the backend has stopped managing positions.

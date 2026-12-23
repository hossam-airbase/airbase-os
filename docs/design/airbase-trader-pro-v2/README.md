# Airbase Trader Pro — UX Architecture V2

**Version:** 2.0.0-concept | **Status:** Approved design baseline | **Runtime:** Non-executable prototype, synthetic data only.

V2 replaces the fixed-dashboard visual model with a workspace-first, chart-centred trading terminal. This directory contains product-wide UX architecture, interaction rules, visual system, screen/workspace mapping and the UI-to-execution safety boundary.

## Documents
- [Workspace-first UX architecture](01-workspace-first-ux-architecture.md)
- [Visual system](02-visual-system.md)
- [Interaction patterns](03-interaction-patterns.md)
- [Trading safety contract](04-trading-safety-contract.md)
- [Screen and workspace map](05-screen-and-workspace-map.md)
- [Reference patterns](06-reference-patterns.md)

## Engineering drawings
- [Workbench layout blueprint](drawings/workbench-layout.svg)
- [Order authorization and reconciliation flow](drawings/order-authorization-flow.svg)

The interactive HTML workstation, PNG visual references and validation scripts remain in the companion concept archive supplied with this delivery. The prototype has no broker connectivity, credentials, network order route or execution capability; all market/account values are synthetic. See [validation and limitations](VALIDATION.md).

## Normative rules
1. Workspaces are the primary user context; screens are functional destinations within them.
2. Panels are independently openable, collapsible, pinnable, resizable and context-aware.
3. Layout state is separate from business, broker, authorization and risk state.
4. UI requests actions; deterministic policy and risk services authorize them.
5. Broker-confirmed state is authoritative for orders, positions, fills, margin and balances.
6. AI is advisory; it cannot authorize, bypass risk, change permissions or call the broker directly.
7. UNKNOWN is a first-class order state; never blind-retry an uncertain broker outcome.
8. Synthetic values must never be mistaken for live prices or account data.

## Scope and release status
Approval of this UX specification does not authorize LIVE trading. It does not establish production readiness, broker certification, security approval, deployment completion or successful end-to-end execution tests. LIVE remains blocked until every engineering, operational, broker-specific and owner-approval gate is independently evidenced.

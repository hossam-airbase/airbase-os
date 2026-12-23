# 03 — Interaction Patterns

## Global interaction model
- Dropdown: anchored choice list; closes on selection, Escape or outside click.
- Popover: compact contextual controls; managed focus and deterministic dismissal.
- Flyout: grouped navigation or tool options.
- Context menu: right-click or explicit overflow action; keyboard equivalent required.
- Docked panel: collapsible, pinnable and resizable; state persisted per workspace.
- Drawer/inspector: contextual detail without losing the underlying task.
- Modal dialog: blocking decision only; trap focus, label purpose, support Escape when safe.
- Command palette: searchable actions with category, keyboard navigation and permission-aware availability.
- Toast: non-blocking outcome only; never sole notification for critical execution/risk events.

## Trading interaction
Order ticket is instrument-aware and displays side, order type, size, duration, price parameters, protection, estimated costs/margin where authoritative, and data provenance. Review is a separate explicit stage. The review summary includes immutable proposal parameters, account/environment, quote timestamp, risk decision, warnings and authorization basis.

The UI must not imply that a click is an accepted order. Distinguish Draft → Proposed → Awaiting Authorization → Submitted → Acknowledged/Rejected → Partially Filled/Filled/Cancelled/Expired/UNKNOWN. Only broker-confirmed events advance broker state.

## Mode-aware authorization
- Observe: read-only.
- Assisted: operator reviews each proposed action; deterministic policy/risk gate still applies.
- Autonomous: owner-approved standing policy permits eligible actions within bounded scope; no hidden per-order human queue. Every order still passes deterministic authorization, risk and technical controls.
AI can propose and explain. It cannot authorize, amend policy, bypass risk or invoke broker execution directly.

## Failure and uncertainty
Timeout after submission is not proof of rejection. Mark outcome UNKNOWN, reconcile by broker order/deal identifiers and idempotency key, and prohibit blind retry until resolved. Display degraded connection, stale quotes, missing account, risk unavailable and reconciliation pending as explicit blocking or warning states according to policy.

## Keyboard and responsive behavior
Document shortcuts centrally; avoid collisions with browser/OS shortcuts. Every pointer action has a keyboard equivalent. On mobile, panels become full-screen sheets or prioritized views; confirmation content remains fully visible and never relies on hover.

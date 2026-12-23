# Airbase Trader Pro V2 — Developer Implementation Roadmap

## Status
The V2 UX architecture is approved as the design baseline. This pull request publishes the normative workspace, visual, interaction, screen-map and trading-safety specifications. The full HTML prototype and visual engineering artifacts remain in the separately supplied concept archive; they are not production code.

## Implementation sequence
1. **Design system foundation:** implement semantic tokens, typography, density modes, responsive breakpoints, focus and accessibility primitives.
2. **Application shell:** workspace selector, compact navigation rail, command palette, notifications, environment/mode/account/connection indicators.
3. **Market workstation frame:** chart host abstraction, chart toolbar, left drawing rail, right widget host, resizable bottom terminal and saved layout model.
4. **Contextual panels:** watchlist, instrument details, depth, news, alerts, object tree and risk inspector with explicit data provenance.
5. **Execution UI:** order ticket, immutable proposal review, status lifecycle and broker-truth projections. Keep order submission disabled until backend release gates are independently met.
6. **Remaining workspaces:** Command Desk, Research Lab, Strategy Studio, Execution Desk, Risk & Portfolio, Mission Control, Broker & Platform Control.
7. **Acceptance:** per-screen responsive/accessibility review, deterministic state tests, failure injection, visual regression and operator acceptance.

## Architecture constraints
- UI uses typed application commands/queries; no direct broker calls.
- Server-side authorization and risk services are authoritative.
- AI remains advisory and cannot authorize execution.
- Account, environment, operating mode, connection and authorization are separate dimensions.
- UNKNOWN submission outcomes require reconciliation; no blind retry.
- Broker-confirmed state is the source of truth for orders, fills, positions and balances.
- User layout persistence must not be conflated with business or broker state.

## LIVE release gates (not satisfied by this PR)
LIVE remains unauthorized. Before any real-capital capability is enabled, require documented evidence for: broker-spec verification; secure secret/session vault and rotation; account/environment isolation; threat model and access-control review; idempotent OMS; immutable event journal and correction/replay; broker reconciliation and discrepancy alerting; deterministic risk limits and protective exits; server-enforced kill switch; observability and incident runbooks; backup/restore and disaster recovery; controlled DEMO soak; independent security and test review; regulatory/compliance review where applicable; explicit owner sign-off.

Any unknown or failed gate blocks LIVE. Keep `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false` until the release process explicitly changes those controls after approval.

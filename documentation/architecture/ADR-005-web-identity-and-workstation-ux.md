# ADR-005: Web identity boundary and workstation UX

- **Status:** Accepted for initial frontend foundation
- **Date:** 2026-12-23
- **Decision owners:** Airbase OS maintainers

## Context

Airbase needs a modern operator interface without conflating identity authentication with account ownership or trading authorization. The existing backend provides Firebase token verification and server-side operator grants but does not yet mount the ASGI middleware in a running API application. The frontend must not invent account state or bypass these controls.

## Decision

1. Build the frontend in apps/web using Next.js 16 App Router, React 19 and TypeScript.
2. Use Firebase JavaScript SDK modular APIs for Google and Email/Password authentication.
3. Configure browser auth with memory-only persistence. Do not persist ID tokens in localStorage or IndexedDB.
4. Obtain ID tokens on demand and send them as Bearer credentials to the same-origin Next.js `/api/*` proxy. Next.js forwards to the server-only `AIRBASE_API_ORIGIN` over HTTPS. The backend remains the authority for token verification and scoped grants.
5. Do not implement persistent browser sessions until a server-managed Firebase session-cookie exchange, CSRF defense, revocation, rotation and logout invalidation are designed and tested.
6. Adopt a risk-first workstation design: operational state, account/environment, broker reconciliation, exposure and drawdown outrank decorative analytics.
7. Render unavailable backend data as explicit disconnected/unknown states. Do not fabricate account balances, positions, risk values or trading performance.
8. Keep frontend code unable to submit broker orders or authorize LIVE trading.

## Consequences

- A page reload requires a new sign-in during the initial phase.
- The web shell now verifies Firebase tokens server-side through `/api/v1/identity/me`. This endpoint proves identity only; account authorization and broker data APIs remain separate. The shell is not an operational trading dashboard.
- API and broker state remain unavailable until backend route wiring and read models are complete.
- A later persistent session ADR may improve usability but increases the security surface and requires CSRF/session lifecycle controls.
- Dependency versions and design tokens must be maintained through CI and reviewed upgrade trains.

## Rejected alternatives

- Firebase default browser persistence: rejected for the initial sensitive trading interface because it stores auth state in browser persistence.
- localStorage token management: rejected because JavaScript-readable bearer credentials increase token exfiltration risk.
- Client-side roles/custom claims as trading authority: rejected; Airbase database grants and deterministic risk controls are authoritative.
- Mock account/performance data in the signed-in workspace: rejected because it can be mistaken for live account truth.

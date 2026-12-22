# Airbase OS Web — architecture and UX specification

**Status:** initial Firebase identity UI and responsive workspace shell implemented. Protected account API route composition and persistent server-managed sessions remain separate acceptance gates; Firebase identity verification is exposed through the runnable ASGI service.

## Product role

The web application is the operator's control surface for Airbase OS. It must never imply that signing in grants broker access or trading authority. Authentication, account ownership, environment selection, entry authorization, and position-management authority are distinct controls.

## Technology baseline

- Next.js 16.5.3 (Active LTS), App Router, React 19.3.1 and TypeScript.
- Firebase JavaScript SDK 13.5.1 modular API.
- CSS custom properties and semantic React components; avoid coupling the product to a short-lived component framework.
- Node.js 24.12+ baseline, matching the Firebase JS SDK 13.5.1 engine requirement.
- Production builds must use supported LTS/security releases, exact dependency versions, and a committed package lock before deployment.

The selected framework and SDK versions reflect the current stable release line at implementation time. Next.js 16 is Active LTS and Firebase's modular SDK is the recommended API for new web apps. Reassess versions at each release train; do not auto-upgrade production dependencies without CI and security review.

## Authentication flow

1. Browser loads public Firebase Web App configuration from NEXT_PUBLIC_FIREBASE_*.
2. Firebase Auth signs in through Google or Email/Password.
3. The client stores Firebase auth state in memory only (inMemoryPersistence); no ID token is persisted in localStorage or IndexedDB.
4. The authenticated API client obtains a current ID token on demand and sends it as a Bearer token to the same-origin `/api/*` route. Next.js proxies the request server-side to `AIRBASE_API_ORIGIN`, which must use HTTPS outside local development.
5. Backend Firebase Admin verification validates signature, issuer, audience, expiry and revocation.
6. Airbase resolves exact server-side operator grants for account, environment and permission. Firebase custom claims are not trading authority.

The initial memory-only approach deliberately requires a fresh sign-in after a page reload. The first backend integration exposes `GET /api/v1/identity/me`, independently verifies the Firebase token and returns minimal identity metadata. The endpoint explicitly returns `authorization: not_evaluated`; no account grant is inferred. A later persistent session design must use Firebase Admin session cookies, HttpOnly, Secure, SameSite policy, CSRF tokens/origin checks, session revocation, rotation, and explicit logout invalidation. That design requires a dedicated ADR and integration tests before adoption.

## UI/UX rules for the 2027 product target

### Operational truth is always visible

- Explicitly distinguish OFFLINE, STARTING, READY, MANAGE ONLY, DEGRADED and active execution states when the backend reports them.
- Distinguish DEMO from LIVE with persistent environment labels and account identity.
- READY is not TRADING. Authentication is not authorization.
- Entry-authorization expiry must never be represented as position-management expiry.
- Unknown/stale/unavailable data must be labeled as such; never substitute zeros or invented metrics.

### Risk-first information hierarchy

When real API data becomes available, prioritize:
1. account identity and environment;
2. broker connectivity and reconciliation freshness;
3. kill switch / trading halt / system lifecycle;
4. exposure, drawdown, daily loss and risk headroom;
5. open positions and protective-order status;
6. orders, fills, strategy health and market data;
7. research and analytics.

Critical states must not rely on color alone. Pair color with labels, icons and explanatory text.

### Visual system

- Dark workstation theme first, with a future light theme through semantic design tokens.
- Neutral graphite surfaces, restrained teal for healthy/interactive states, amber for warnings, red for critical states.
- Tabular numerals for monetary/risk values; monospace only for identifiers, timestamps and telemetry.
- Dense but legible layouts, consistent spacing, clear grouping and responsive information density.
- System font stacks in the foundation to avoid third-party font requests and prevent an external font service from becoming a runtime dependency.
- Motion is purposeful, brief and disabled/reduced under prefers-reduced-motion.

### Accessibility and interaction

- Target WCAG 2.2 AA.
- Semantic landmarks, keyboard navigation, visible focus, accessible names, form labels and live error announcements.
- Touch targets and responsive navigation appropriate for mobile.
- Destructive or high-impact actions require explicit confirmation, scope display and a clear result.
- Never hide broker/account environment or risk state behind hover-only controls.

### Data integrity and failure states

Every data panel must support loading, empty, stale, disconnected, unauthorized, rejected and degraded states. API errors must be observable and traceable without logging tokens, credentials or personal account data. The frontend must not make execution decisions or calculate authoritative risk limits.

## Current implementation scope

- Firebase Google and Email/Password sign-in.
- Account creation and sign-out.
- Memory-only auth persistence.
- Typed same-origin API request boundary using Firebase ID tokens.\n- Backend ASGI composition root and `GET /api/v1/identity/me` token-verification endpoint.
- Responsive identity and operations workspace shell.
- Explicit API/broker/risk unavailable states; no fake balances, positions or performance.
- Web CI type-check and production build.

## Explicitly not implemented

- Protected account route composition and route-policy injection; the identity endpoint is available, but account data routes are not yet implemented.
- /api/v1 account discovery and read models.
- Firebase session-cookie endpoints.
- Capital.com credential onboarding or broker connection.
- DEMO/LIVE account selection, live-entry authorization or position-management grants.
- OMS, order submission, close/modify actions, or trading controls.
- Real-time market/account streaming.

The workspace is a UI foundation, not an operational trading console. Execution controls must not be added until the backend contracts, authorization, audit and risk gates are implemented and tested.

## Release gates

- Commit a generated npm lockfile and use npm ci.
- Run web CI against the exact PR head.
- Verify Google and Email/Password sign-in against the provisioned Firebase development project.
- Test popup cancellation, disabled users, unauthorized domains, provider-disabled errors and account recovery.
- Implement and test server-side session or short-lived bearer lifecycle.
- Deploy the ASGI identity service with Firebase Admin Application Default Credentials and `AIRBASE_FIREBASE_PROJECT_ID`.\n- Configure the deployed Next.js server's `AIRBASE_API_ORIGIN` and prove the same-origin proxy.\n- Compose protected account routes with the DB-backed grant authorizer and server-owned route-policy resolver.
- Add visual regression, accessibility and browser end-to-end tests.
- Keep all broker execution disabled until independent risk and broker acceptance gates pass.

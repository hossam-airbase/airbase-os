# Airbase Trader Pro Web — architecture and UX specification

**Status:** authenticated Firebase workspace and Capital.com DEMO account-selection vertical slice implemented. Deployment and live broker acceptance remain pending. No LIVE execution is enabled.

## Product role

The web application is the operator control surface. It must distinguish identity, broker authentication, account selection, account authorization, entry authorization and position-management authority. Signing in or activating a broker account never implies permission to trade.

## Technology baseline

- Next.js 16.5.3, React 19.3.1, TypeScript 5.9.
- Firebase JavaScript SDK 13.5.1; Node.js 24.12+.
- Python ASGI backend with Firebase Admin token verification.
- Same-origin Next.js proxy to the API via server-only `AIRBASE_API_ORIGIN`.
- Semantic CSS tokens and accessible React components.

## Identity and broker connection

1. Browser loads public Firebase Web App configuration from `NEXT_PUBLIC_FIREBASE_*`.
2. Firebase Auth signs in through Google or Email/Password.
3. Client auth state is memory-only; reload requires sign-in again.
4. The client obtains a fresh Firebase ID token on demand and sends it to a same-origin `/api/*` path. Next.js proxies server-side to `AIRBASE_API_ORIGIN`; hosted origins must use HTTPS.
5. Backend Firebase Admin verifies the token, project, expiry and revocation.
6. The DEMO broker API is scoped by verified Firebase subject and stores the Capital.com provider/session only in process memory.
7. Operator enters Capital.com DEMO credentials in the workspace. Credentials and CST/X-SECURITY-TOKEN never return to the browser.
8. Backend authenticates and lists all accounts. Broker's initial active account is informational only.
9. Operator explicitly selects an ENABLED account. Backend calls the account-switch endpoint and then reads the active broker session back.
10. UI reports success only when the exact selected account ID is independently confirmed.

## Account-selection API

| Method | Path | Function |
|---|---|---|
| POST | `/api/v1/broker/capital/DEMO/connect` | Authenticate and discover accounts |
| GET | `/api/v1/broker/capital/DEMO/accounts` | Refresh broker account list/state |
| PUT | `/api/v1/broker/capital/DEMO/account` | Explicitly activate and verify an account |
| POST | `/api/v1/broker/capital/DEMO/disconnect` | Clear the current subject's in-memory connection |

All routes require a Firebase bearer token. Responses are no-store. No account ID is preconfigured. No order-submission method is exposed.

## Security and reliability constraints

- Fixed Capital.com DEMO host; no client-supplied base URL and no LIVE fallback.
- Account activation requires an account from the current broker list and ENABLED status.
- Failed or ambiguous account switches are not blindly retried. A new authenticated read of broker state is required.
- Broker credentials and session tokens are process-local and volatile. API must run with exactly one worker and one instance.
- Restart, redeploy, free-tier sleep or 15-minute idle expiry requires re-authentication.
- This is not a durable credential vault or multi-tenant production service. KMS-backed encryption, distributed session fencing/locks, revocation and audit controls are production prerequisites.
- `CAP_ALLOW_TRADING=false`; account selection is not OMS/risk authorization.

## Risk-first UI hierarchy

When data becomes available, prioritize:
1. Environment and broker account identity.
2. Broker connectivity and reconciliation freshness.
3. Kill switch, trading halt and lifecycle state.
4. Exposure, drawdown, daily loss and risk headroom.
5. Open positions and protective-order status.
6. Orders, fills, strategy health and market data.
7. Research and analytics.

Never invent balances, positions, prices or performance. Unknown, stale and unavailable data must be labeled explicitly.

## Accessibility and interaction

- Target WCAG 2.2 AA.
- Semantic landmarks, keyboard navigation, visible focus, accessible labels and live error announcements.
- Touch-friendly responsive layout and reduced-motion support.
- High-impact actions require explicit confirmation and clear scope/result.
- Environment and risk state must never rely on color alone.

## Deployment

The repository's `render.yaml` describes a supervised free-tier DEMO deployment with one Python API service and one Next.js web service. Free-tier sleep/cold starts are expected and make it unsuitable for unattended execution. Firebase Admin service-account credentials must be installed as a protected runtime secret file; they must never enter the web build or source.

See [API deployment and DEMO acceptance](API_DEPLOYMENT.md).

## Explicitly not implemented

- LIVE broker authentication or LIVE account selection.
- Order submission, amendment, cancellation or position closing through this workspace.
- Strategy/AI execution or autonomous risk decisions.
- Durable KMS-backed broker credential/session vault or multi-replica support.
- Production-grade operator grants, full audit UI, persistent server-managed browser sessions or production SLA.
- Production financial/regulatory compliance sign-off.

These are separate engineering and acceptance milestones, not implied by the DEMO account-selection UI.

# Airbase OS Web

Next.js App Router frontend for Airbase OS identity entry and the first operational workspace shell.

## Stack

- Next.js 16.5.3 (Active LTS), React 19.3.1, TypeScript 5.9.
- Firebase JavaScript SDK 13.5.1 modular API.
- Node.js 24.12 or newer (required by the selected Firebase SDK release).
- CSS design tokens and semantic components; no UI framework lock-in.

Versions are pinned to stable releases current at implementation time. Keep production deployments on supported LTS/security releases.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set `NEXT_PUBLIC_FIREBASE_API_KEY` from the Firebase Web App settings. The other project values are already set to the Airbase development project defaults.
3. Install dependencies with npm, then run `npm run dev` from this directory.
4. Open `http://localhost:3000`.

Enable Google and Email/Password providers in Firebase Authentication and add the local host to Authorized domains.

## Authentication security

- Firebase Auth uses `inMemoryPersistence`; the SDK does not persist the browser auth session to localStorage or IndexedDB.
- A page reload requires the operator to authenticate again. This is intentional until the server-managed Firebase session-cookie flow is implemented and accepted.
- The client requests a fresh Firebase ID token only when calling the Airbase API. It sends the token in the Authorization header to a same-origin `/api/*` route. Next.js proxies that route server-side to `AIRBASE_API_ORIGIN`; the destination must use HTTPS outside local development. Browser caching, ambient cookies and redirects are disabled.
- Never put Firebase Admin service-account credentials, Capital.com credentials, or other secrets in `NEXT_PUBLIC_*` variables.
- The Firebase web configuration is public client configuration, not an authorization secret.
- Firebase authentication does not create Airbase operator grants, connect a broker, or authorize DEMO/LIVE trading.

## Current integration boundary

The frontend now calls `GET /api/v1/identity/me` through a same-origin Next.js proxy. The runnable `airbase-api` ASGI service independently verifies the Firebase ID token using Firebase Admin Application Default Credentials and returns minimal identity metadata. This proves authentication only; it does not grant account permissions. Protected account routes still require the separately injected Airbase grant authorizer and route-policy resolver; account discovery and broker data routes are not yet available. Until that backend work is complete, the workspace deliberately reports API and broker connectivity as unavailable; it does not display fabricated account balances or trade data.

## Design direction

The UI is a risk-first workstation foundation: explicit disconnected states, high-signal status hierarchy, responsive navigation, accessible focus states, reduced-motion support, and no simulated performance figures. Extend the token system rather than introducing one-off styles.

# Airbase OS Web

Next.js App Router operator workspace for Airbase OS. This is a supervised DEMO acceptance interface, not a production trading terminal.

## Stack

- Next.js 16.5.3, React 19.3.1, TypeScript 5.9.
- Firebase JavaScript SDK 13.5.1.
- Node.js 24.12+.
- Firebase in-memory auth persistence; reload requires sign-in again.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set the Firebase Web App public configuration values. The sample values refer to the Airbase development Firebase project.
3. Start the backend with `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development` and Firebase Admin Application Default Credentials:
   `pip install -e ".[firebase,api]"` then `airbase-api`.
4. Set `AIRBASE_API_ORIGIN=http://127.0.0.1:8000` in the Next.js server environment for local development only.
5. Run `npm ci`, `npm run dev`, then open `http://localhost:3000`.
6. Add the local hostname to Firebase Authentication authorized domains.

## Broker connection and account selection

The Capital.com DEMO panel:
- Sends the operator-entered DEMO API key, identifier and API password to the same-origin Next.js proxy over HTTPS in hosted environments.
- Calls the Firebase-verified backend. Broker credentials and CST/X-SECURITY-TOKEN remain server-side and are not written to browser storage.
- Displays the broker-returned account list and the broker's current active account as informational state.
- Requires an explicit operator selection before the backend sends the documented account-switch request.
- Reports activation only after a separate broker session read-back confirms the exact selected account.
- Supports refresh and explicit disconnect.

There is no `CAP_ACCOUNT_ID`, automatic selection, LIVE account path or order submission.

## Hosting constraints

The initial DEMO API keeps provider credentials and ephemeral broker sessions in process memory. Run exactly one API worker and one instance. Restarts, free-tier sleep and 15-minute idle expiry require the operator to reconnect. Do not scale horizontally.

The Render Blueprint in the repository defines a free-tier DEMO API and web service for supervised acceptance. Free hosting may sleep and is not suitable for unattended trading or production capital management. See [API deployment](../../docs/API_DEPLOYMENT.md).

## Security boundaries

- Firebase sign-in is not broker authentication, account authorization or trading authorization.
- The DEMO account selector is not an OMS/risk approval.
- Keep `CAP_ALLOW_TRADING=false`.
- Never expose Firebase Admin service-account credentials, Capital.com credentials or broker session tokens in client-side variables, source, logs or browser storage.
- Do not use a real-money account with this build.

## Current exclusions

No LIVE authentication, order submission, close/modify positions, strategy execution, persistent server-side browser session, encrypted broker credential vault, multi-worker session coordination or production SLA is implemented. Those are separate reviewed milestones.

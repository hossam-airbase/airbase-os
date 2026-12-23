# TDP-007A — Authenticated Capital.com DEMO Account API and UI

**Status:** Implemented on a dependent draft branch; broker acceptance pending.  
**Parent:** TDP-007 / PR #9 (work/tdp-007-capital-demo-auth).  
**Environment:** DEMO only. LIVE authentication and execution are out of scope.

## 1. Objective

Complete the operator-facing connection flow without allowing a browser to call Capital.com directly:

1. Operator signs in through Firebase.
2. Operator enters Capital.com DEMO API key, identifier and API password in the authenticated Airbase workspace.
3. The browser sends the values only to the same-origin Airbase API proxy over HTTPS.
4. The API verifies the Firebase ID token and keys the connection by verified Firebase subject.
5. The server authenticates to the fixed Capital.com DEMO host and retrieves the complete broker account list.
6. Airbase displays all broker-returned accounts. It does not automatically select the broker's initial active account.
7. Operator explicitly selects an account.
8. The server sends the documented account-switch request and independently reads the active session back. The UI displays success only after exact ID verification.

The broker's initially active account is shown as broker state, not represented as the Airbase operator's explicit selection.

## 2. Request flow

\`\`\`mermaid
sequenceDiagram
    actor Operator
    participant UI as Next.js workspace
    participant API as Firebase-verified ASGI API
    participant Registry as DEMO connection registry
    participant Broker as Capital.com DEMO

    Operator->>UI: Enter API key, identifier, API password
    UI->>API: POST /connect + Firebase bearer token
    API->>API: Verify Firebase token and subject
    API->>Registry: Create subject-scoped provider
    Registry->>Broker: POST /api/v1/session
    Broker-->>Registry: CST + X-SECURITY-TOKEN
    Registry->>Broker: GET /api/v1/session
    Registry->>Broker: GET /api/v1/accounts
    Registry-->>API: Full account list, no Airbase selection
    API-->>UI: Sanitized account metadata
    Operator->>UI: Explicitly choose account
    UI->>API: PUT /account + Firebase bearer token
    API->>Registry: Activate selected ID
    Registry->>Broker: PUT /api/v1/session {accountId}
    Registry->>Broker: GET /api/v1/session
    Broker-->>Registry: Active account ID
    Registry-->>UI: Success only on exact ID match
\`\`\`

## 3. API contract

All endpoints require a valid Firebase ID token in Authorization: Bearer. Responses use Cache-Control: no-store, private. Credentials are accepted only in the connect request body and are never returned.

| Method | Path | Purpose |
|---|---|---|
| POST | /api/v1/broker/capital/DEMO/connect | Authenticate and discover all accounts |
| GET | /api/v1/broker/capital/DEMO/accounts | Refresh account list and report broker/selected account state |
| PUT | /api/v1/broker/capital/DEMO/account | Explicitly activate a selected account and verify it |
| POST | /api/v1/broker/capital/DEMO/disconnect | Clear this subject's in-memory connection |

Connect body:

\`\`\`json
{
  "api_key": "operator-entered DEMO API key",
  "identifier": "Capital.com login identifier",
  "api_password": "Capital.com API password"
}
\`\`\`

Activation body:

\`\`\`json
{ "account_id": "exact ID returned by discovery" }
\`\`\`

No CAP_ACCOUNT_ID environment variable or automatic account selection exists.

## 4. Security and reliability controls

- Fixed DEMO API host; no user-controlled base URL and no LIVE fallback.
- Firebase identity is verified server-side for every broker API request.
- Connection registry is partitioned by verified Firebase subject.
- Credential request body is bounded to 16 KiB.
- Credentials and session tokens are never returned to the browser after connect; CST and X-SECURITY-TOKEN remain server-side.
- Account activation accepts only a currently discovered, uniquely matching, ENABLED account.
- Account activation is not trading authorization; OMS, risk gate, account grant, kill switch and execution feature flags remain independent.
- A failed or ambiguous switch does not return success. The provider clears its selected-account capability before the switch and only restores it after read-back verification.
- The API never retries an account-switch mutation after an ambiguous transport failure.
- Explicit disconnect removes the subject's in-memory provider.
- The UI clears API key and password fields after a successful connection and does not persist broker credentials in browser storage.

## 5. Deliberate deployment limitation — NOT PRODUCTION-SCALE READY

This first vertical slice stores provider objects, credentials and ephemeral broker session tokens in process memory. The API enforces exactly one worker. Consequences:

- Restart, redeploy or process eviction requires the operator to authenticate again.
- Multiple workers or replicas would have independent session registries and are explicitly rejected by the current launcher.
- An idle registry entry expires after 15 minutes.
- This is a controlled DEMO integration slice, not a durable multi-tenant credential vault.

**Before production or horizontal scaling:** implement a BrokerCredentialVault and BrokerSessionStore backed by a managed KMS/envelope-encrypted secret store, strict tenant ownership, audit events, rotation and revocation, per-account distributed locking, bounded TTL, and atomic session-generation fencing. Do not move broker credentials into PostgreSQL plaintext, browser storage, GitHub source, or ordinary environment variables. Until that architecture is implemented and reviewed, deploy at most one API process for supervised DEMO testing.

## 6. Broker facts requiring acceptance

VERIFY_AGAINST_BROKER_SPEC:
- Whether PUT /api/v1/session rotates CST or X-SECURITY-TOKEN and exact token reuse semantics.
- Whether an account switch can succeed when the client receives a timeout or connection reset.
- Session state behavior across broker account types and WebSocket subscriptions.
- Account-type eligibility and account-level permission semantics.
- Whether the broker's account list is stable during a concurrent account switch.

On ambiguous switch outcome, do not retry the PUT. Re-authenticate and perform read-only GET /session plus GET /accounts; only an explicit subsequent user action may initiate another switch.

## 7. Acceptance gates

1. CI green on the exact branch head.
2. Mocked tests prove Firebase auth, user isolation, full account discovery, explicit activation, disabled-account rejection, and disconnect.
3. Protected GitHub DEMO workflow authenticates using repository Environment secrets; no secret value is exposed.
4. Actual operator DEMO discovery confirms all expected accounts.
5. Operator explicitly selects an account; broker read-back matches exactly.
6. No order submission is part of this acceptance. CAP_ALLOW_TRADING=false remains unchanged.

## 8. Reverse-engineering reference

The design follows the provider/adapter boundary already established in TDP-007 and the account-session pattern documented by Capital.com: create a session, list accounts, explicitly switch, then read back broker state. The UI treats broker truth and Airbase operator intent as separate state, avoiding the common anti-pattern of assuming the broker's default active account is the intended trading account.

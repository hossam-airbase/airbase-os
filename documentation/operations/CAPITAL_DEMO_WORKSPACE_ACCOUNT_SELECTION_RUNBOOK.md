# Airbase Trader Pro — Capital.com DEMO Authenticated Workspace Connection Runbook

## Prerequisites

- TDP-001 through TDP-007A integrated into `main`.
- Exact-main Python CI green.
- Render Blueprint reviewed and both DEMO services created.
- API is HTTPS, Firebase Admin runtime identity is configured, and API is limited to one worker/instance.
- Firebase Authentication authorized domain includes the deployed web hostname.
- Capital.com DEMO API credentials are available to the operator.

## Operator flow

1. Sign in to Airbase using the Firebase identity configured for the development workspace.
2. Open the Capital.com DEMO account panel.
3. Enter the Capital.com DEMO API key, identifier and API password.
4. Submit **Authenticate & discover accounts**.
5. Verify that the returned account list matches the accounts visible in Capital.com.
6. Choose the exact account intended for Airbase.
7. Submit **Activate selected account**.
8. Confirm the UI reports verified activation only after the broker's active-session read-back returns the selected account ID.
9. Keep `CAP_ALLOW_TRADING=false`. Do not attempt order submission as part of account-selection acceptance.

## Credential handling

- Enter broker credentials only in the authenticated Airbase workspace over HTTPS.
- Never paste them into chat, GitHub issues, pull-request comments, source files, browser developer tools, or logs.
- Credentials and CST/X-SECURITY-TOKEN are retained only in API process memory for the current connection.
- Use Disconnect when finished.
- A process restart, free-tier sleep or 15-minute inactivity expiry requires re-authentication.
- Do not run multiple API workers or replicas. The launcher rejects worker counts other than one.

## Failure handling

| Symptom | Safe action |
|---|---|
| `CAPITAL_CREDENTIALS_REQUIRED` | Re-enter the API key, identifier and API password. |
| `CAPITAL_DEMO_AUTHENTICATION_REJECTED` | Verify that the credentials belong to the DEMO environment and are current. |
| `CAPITAL_DEMO_CONNECTION_REQUIRED` or `_EXPIRED` | Re-authenticate through the UI. |
| `CAPITAL_DEMO_ACCOUNT_NOT_ENABLED` | Select an ENABLED account returned by discovery. |
| `CAPITAL_DEMO_ACCOUNT_SWITCH_VERIFY_FAILED` or `_MISMATCH` | Do not repeat the switch immediately. Re-authenticate, refresh broker state, compare active account IDs, then decide explicitly. |
| `CAPITAL_DEMO_TRANSPORT_FAILED` | Treat a failed PUT as ambiguous. Do not retry it blindly; re-authenticate and read back active session state. |
| `IDENTITY_PROVIDER_UNAVAILABLE` | Retry only after Firebase connectivity is restored. |

## Acceptance evidence

Record the following in the protected acceptance log without including credentials or tokens:

- Commit SHA and CI/deployment run URLs.
- Environment = DEMO.
- Discovered account count and masked account IDs.
- User-selected account ID (mask in broadly visible logs).
- Broker read-back result and timestamp.
- Confirmation that `CAP_ALLOW_TRADING=false` and no orders were submitted.

## Production blocker

This implementation is a single-process DEMO acceptance slice. Do not treat it as a production multi-user credential vault. Before any production rollout or horizontal scaling, replace the process-local registry with an encrypted KMS-backed credential/session store, distributed per-account locking, revocation, and auditable session lifecycle.

# Capital.com DEMO Authentication and Account Discovery Acceptance

## Objective
Prove protected DEMO authentication and enumerate broker-reported accounts without choosing or switching an account and without submitting an order.

## GitHub Environment
Configure `capital-demo-acceptance` with secrets:
- `CAP_API_KEY`
- `CAP_API_PASSWORD`
- `CAP_IDENTIFIER`

Do not configure `CAP_ACCOUNT_ID`. The user selects an account in the Airbase application after the account list is displayed.

## Pass 1 — authentication and discovery
1. Run Actions → Capital.com DEMO Authentication Acceptance.
2. Approve the protected environment deployment if required.
3. Confirm successful authentication and account list retrieval.
4. Confirm the active account is reported for information only.
5. Confirm output does not contain credentials or session tokens.
6. Confirm no PUT account-switch request and no order endpoint is invoked by this acceptance script.

## Pass 2 — application account selection (separate acceptance)
1. Display the discovered accounts to the authenticated user.
2. Require explicit selection; do not preselect based on broker active account or a configured ID.
3. Backend sends `PUT /api/v1/session` with the selected account ID.
4. Backend performs `GET /api/v1/session` and verifies exact active account ID.
5. Reject failed/mismatched verification and withhold account-scoped headers.
6. Confirm session expiry invalidates the prior activation and requires reauthentication, rediscovery and explicit activation.

## Safety
- Workflow pins `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false`.
- Workflow has `contents: read` only.
- No order submission is possible in this acceptance script.
- DEMO and LIVE hosts and credentials must remain isolated.
- Account activation is not execution authorization; existing OMS, risk and kill-switch controls remain mandatory.

## Evidence
Retain workflow URL, commit SHA, timestamp, environment, authentication outcome and account count. Treat account IDs as sensitive operational metadata and avoid publishing them in public logs where possible. Never export credentials or session tokens.

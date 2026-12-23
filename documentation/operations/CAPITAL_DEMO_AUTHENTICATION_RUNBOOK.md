# Capital.com DEMO Authentication and Account Selection Runbook

## Scope

This runbook covers protected CI discovery and the authenticated Airbase workspace account-selection flow. The CI workflow authenticates and lists accounts only; it does not switch accounts or submit orders. The workspace requires a separate explicit user action to activate the chosen account.

## Protected GitHub configuration

GitHub → Settings → Environments → `capital-demo-acceptance`:
- Secret `CAP_API_KEY`
- Secret `CAP_API_PASSWORD`
- Secret `CAP_IDENTIFIER`

Do not configure `CAP_ACCOUNT_ID`. The account ID is discovered from the broker and selected explicitly by the operator in Airbase.

Never paste credential values into chat, issues, pull requests, source files, CI output or screenshots. CST and X-SECURITY-TOKEN are ephemeral runtime tokens and must not be persisted as static secrets.

## Phase A — protected discovery

1. Open GitHub → Actions → **Capital.com DEMO Authentication Acceptance**.
2. Select **Run workflow** against `main`.
3. Confirm the protected `capital-demo-acceptance` environment is selected and its required secrets are configured.
4. Confirm the run sets `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false`.
5. Review only sanitized account metadata. Never print credentials or session tokens.
6. This workflow does not switch accounts and does not submit orders.

## Phase B — workspace account activation

1. Deploy the DEMO-only API and web workspace according to [API_DEPLOYMENT.md](../../docs/API_DEPLOYMENT.md).
2. Sign in using the configured Firebase development project.
3. Open the Capital.com DEMO account panel and enter the DEMO API key, identifier and API password directly in the workspace over HTTPS.
4. Confirm the complete account list is returned by Capital.com.
5. Treat the broker's initial active account as informational only.
6. Explicitly select an ENABLED account and submit **Activate selected account**.
7. Confirm Airbase reports success only after the API reads the active account ID back from Capital.com and it exactly matches the operator's choice.
8. Keep `CAP_ALLOW_TRADING=false`. Do not submit an order as part of this acceptance.

## Stop conditions

Stop if authentication fails, response tokens are missing, account data is malformed or duplicated, the selected ID is not in the latest account list, the broker rejects the switch, or read-back does not match the user's selection. Never treat an ambiguous switch as successful. Do not blindly retry an account-switch mutation or any order mutation after an ambiguous outcome.

## Acceptance evidence

Record commit/deployment IDs, timestamp, account count, masked account identifier, broker read-back result and confirmation that no order was submitted. Never record credentials, bearer tokens, CST or X-SECURITY-TOKEN.

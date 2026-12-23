# Capital.com DEMO Authentication Runbook

## Scope
This runbook covers account authentication and discovery only. It does not authorize order submission or LIVE trading.

## Required protected configuration
GitHub → repository → Settings → Environments → `capital-demo-acceptance`:
- Add `CAP_API_KEY` as an environment secret.
- Add `CAP_API_PASSWORD` as an environment secret (the custom API password generated for API access, not an assumed website password).
- Add `CAP_IDENTIFIER` as an environment secret.
`CAP_ACCOUNT_ID` is optional for the first run. After reviewing the account list returned by Capital.com, set it as a protected environment variable to identify the exact DEMO account to validate.

Do not paste values into issues, pull requests, chat, source files, CI output or screenshots. Do not store CST or X-SECURITY-TOKEN; the provider obtains these at runtime.

## Safe acceptance sequence
1. Confirm the API key belongs to a DEMO account.
2. Run the authentication-only workflow after it is reviewed and protected by environment approval. Leave `CAP_ACCOUNT_ID` unset for this discovery pass.
3. Review the primary/sub-account list from `GET /api/v1/accounts`, including account IDs, account types, status and currency. The active account is identified independently by authenticated `GET /api/v1/session`.
4. Select the intended DEMO CFD account explicitly and set its ID in `CAP_ACCOUNT_ID`; do not assume the primary account is the desired account.
5. Rerun the workflow. It must validate the selected ID against exactly one ENABLED CFD account before marking selection accepted.
6. Record only non-sensitive evidence: timestamp, environment=DEMO, account type, enabled status and currency.
7. Confirm that session headers are withheld until account selection and verification succeed, and that the provider re-authenticates and re-verifies after its conservative idle expiry threshold.
8. Leave `CAP_ALLOW_TRADING=false`. Authentication success is not execution authorization.

## Stop conditions
Stop if the account ID differs, the account is not CFD/ENABLED, response headers are missing, session errors occur, or any secret appears in logs. Do not retry order mutations after ambiguous outcomes.

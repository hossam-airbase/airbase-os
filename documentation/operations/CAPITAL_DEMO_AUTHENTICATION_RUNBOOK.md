# Capital.com DEMO Authentication Runbook

## Scope
This runbook covers account authentication and discovery only. It does not authorize order submission or LIVE trading.

## Required protected configuration
GitHub → repository → Settings → Environments → `capital-demo-acceptance`:
- Add `CAP_API_KEY` as an environment secret.
- Add `CAP_API_PASSWORD` as an environment secret (the custom API password generated for API access, not an assumed website password).
- Add `CAP_IDENTIFIER` as an environment secret.
- After discovery, add `CAP_ACCOUNT_ID` as a protected environment variable or secret according to the workflow's access model.

Do not paste values into issues, pull requests, chat, source files, CI output or screenshots. Do not store CST or X-SECURITY-TOKEN; the provider obtains these at runtime.

## Safe acceptance sequence
1. Confirm the API key belongs to a DEMO account.
2. Run the authentication-only workflow after it is reviewed and protected by environment approval.
3. Verify the active account ID through authenticated `GET /api/v1/session`, then verify exactly one matching ENABLED CFD account through `GET /api/v1/accounts`. The login response alone is not accepted as proof of the active account.
4. Record only non-sensitive evidence: timestamp, environment=DEMO, account type, enabled status and currency.
5. Confirm that session headers are withheld until account verification succeeds, and that the provider re-authenticates and re-verifies the account after its conservative idle expiry threshold.
6. Leave `CAP_ALLOW_TRADING=false`. Authentication success is not execution authorization.

## Stop conditions
Stop if the account ID differs, the account is not CFD/ENABLED, response headers are missing, session errors occur, or any secret appears in logs. Do not retry order mutations after ambiguous outcomes.

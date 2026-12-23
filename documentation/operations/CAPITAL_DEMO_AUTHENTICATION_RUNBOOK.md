# Capital.com DEMO Authentication and Account Selection Runbook

## Scope
This runbook authenticates to Capital.com DEMO and discovers available accounts. The acceptance script does not switch accounts and does not submit orders. Account activation is a separate authenticated user action in the Airbase application.

## Protected configuration
GitHub → Settings → Environments → `capital-demo-acceptance`:
- Secret `CAP_API_KEY`
- Secret `CAP_API_PASSWORD`
- Secret `CAP_IDENTIFIER`

Do not configure `CAP_ACCOUNT_ID`. It is not a deployment secret or operator setting; the account ID comes from the broker's authenticated account list and is selected by the user in the application.

Never paste credential values into chat, issues, pull requests, source files, CI output or screenshots. CST and X-SECURITY-TOKEN are ephemeral runtime tokens and must not be persisted as static secrets.

## Acceptance sequence
1. Confirm the API key is for DEMO.
2. Run the protected authentication workflow.
3. Confirm the workflow authenticates and returns the broker-reported account list.
4. Review the active account ID as informational state only.
5. In the future Airbase account selector, present the returned accounts and require an explicit user selection.
6. Backend must send documented `PUT /api/v1/session` with the selected `accountId`.
7. Backend must verify the result using authenticated `GET /api/v1/session`.
8. Only then may account-scoped headers be supplied to account operations.
9. Keep `CAP_ALLOW_TRADING=false` throughout authentication and account-selection acceptance.

## Stop conditions
Stop if authentication fails, response tokens are missing, account data is malformed or duplicated, the selected ID is not in the latest account list, the broker rejects the switch, or read-back does not match the user's selection. Never treat an ambiguous switch as successful. Do not retry an order mutation after an ambiguous outcome.

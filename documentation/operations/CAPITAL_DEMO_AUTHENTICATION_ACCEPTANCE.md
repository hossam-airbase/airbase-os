# Capital.com DEMO Authentication Acceptance

## Objective
Prove that protected DEMO credentials can authenticate and that Airbase can enumerate the primary/sub-accounts and identify the active account. Optionally validate one operator-selected CFD account. This workflow never submits, amends, or closes an order.

## GitHub Environment
Configure `capital-demo-acceptance` with these secrets:
- `CAP_API_KEY`
- `CAP_API_PASSWORD`
- `CAP_IDENTIFIER`

Do not configure `CAP_ACCOUNT_ID` for the initial discovery pass. It is an optional environment variable used only after the operator reviews the discovered accounts and chooses one.

## Acceptance passes
### Pass 1 — discover accounts
1. Run Actions → Capital.com DEMO Authentication Acceptance.
2. Approve the protected environment deployment if GitHub requests approval.
3. Confirm the run identifies the active account and lists all accounts returned by Capital.com with ID, account type, enabled status and currency.
4. Select the intended DEMO CFD account. Do not assume the primary account is the desired one.

### Pass 2 — validate explicit selection
1. Set `CAP_ACCOUNT_ID` as an environment variable in `capital-demo-acceptance`.
2. Rerun the same workflow.
3. Confirm the selected account resolves to exactly one account with `accountType=CFD` and `status=ENABLED`.

## Safety properties
- Workflow hard-codes `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false`.
- GitHub Actions token has `contents: read` only.
- No order-submission code is invoked.
- API key, API password, login identifier, CST and X-SECURITY-TOKEN are never printed.
- Account selection is explicit; discovery never silently switches the active broker account.

## Failure handling
Stop on authentication rejection, missing session headers, missing active account identity, malformed or duplicate account records, active account absent from the returned account list, or selected account mismatch / disabled / non-CFD status. Do not retry order mutations after ambiguous outcomes.

## Evidence
Retain the workflow run URL, commit SHA, timestamp, environment name, active-account match result, discovered account count and selected account type/status. Do not export secrets or session tokens into artifacts.

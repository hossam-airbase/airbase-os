# TDP-007 — Capital.com Authentication, Account Discovery and Activation

## Status
Implementation branch: `work/tdp-007-capital-demo-auth`, stacked on TDP-006. Current acceptance scope is DEMO authentication and account discovery. No LIVE execution is enabled.

## Product workflow
Airbase must not require a preconfigured `CAP_ACCOUNT_ID` and must never choose an account implicitly.

1. User selects the environment (DEMO or LIVE) and enters the broker credentials through a protected server-side flow.
2. Airbase authenticates against the environment-specific Capital.com API host.
3. Airbase retrieves every account returned by authenticated `GET /api/v1/accounts`.
4. Airbase displays account identity, type, status and currency to the user.
5. User explicitly selects one account.
6. Backend sends `PUT /api/v1/session` with the selected `accountId`.
7. Backend reads `GET /api/v1/session` and verifies that the broker reports the selected account as active.
8. Only after read-back verification may account-scoped session headers be released to downstream services.

The active account on initial login is informational only; it is not treated as user consent to activate that account for Airbase operations.

## Design and safety boundaries
- Immutable typed credentials, account and session records.
- Injected transport for deterministic contract tests.
- Current implementation pins requests to the official DEMO host.
- Session creation and account activation are serialized within one process using an `RLock`; this is not distributed coordination.
- Nine-minute provider-observed idle threshold is conservative relative to Capital.com's documented ten-minute session inactivity.
- `GET /accounts` discovery does not switch accounts.
- `activate_account(account_id)` accepts only an ID found in the latest authenticated account list and requires an ENABLED account.
- Account activation uses documented `PUT /session` then independently verifies `GET /session`.
- No account-scoped headers are released until explicit activation and read-back verification succeed.
- Authentication and account selection do not submit, amend or close orders.
- Existing OMS/risk/kill-switch/lifecycle controls remain mandatory for all order mutations.
- Never log credentials, CST, X-SECURITY-TOKEN, authorization headers or raw authentication payloads.

## Environment separation
DEMO and LIVE must use distinct, pinned API base URLs and independent credential configuration. A DEMO session must never fall back to LIVE and vice versa. This PR's provider is DEMO-only. LIVE authentication and activation must be implemented as a separate, explicitly approved milestone with the same account-selection contract; do not enable LIVE by changing a runtime string or environment variable in this DEMO adapter.

## Account eligibility
The UI may display every broker-reported account. Account activation requires broker status `ENABLED`. Airbase's CFD execution adapter must independently reject unsupported account types (for example, non-CFD) before any order path. Display/activation is not trading authorization.

## Failure modes
| Failure | Required behavior |
|---|---|
| Missing/invalid credentials | Reject authentication; sanitized error |
| Missing CST or X-SECURITY-TOKEN | Fail closed |
| Malformed/duplicate account list | Reject discovery |
| Active account absent from returned list | Reject discovery |
| User selects an ID not in latest list | Reject activation |
| Selected account disabled | Reject activation |
| PUT /session rejected or times out | Do not assume activation; require fresh broker verification |
| GET /session does not return selected ID | Fail closed; no account headers |
| Session expires | Reauthenticate, rediscover and require explicit reactivation |
| Ambiguous order mutation | Preserve unknown state; never blind retry |

## Broker contract
Official Capital.com documentation describes `GET /accounts`, `GET /session`, and `PUT /session` with `accountId` to switch the active account. It documents that switching account type removes WebSocket subscriptions; subscriptions must be re-established. See [Capital.com Public API](https://open-api.capital.com/).

`VERIFY_AGAINST_BROKER_SPEC`: live-vs-demo account enumeration semantics; whether account-switch response rotates CST or X-SECURITY-TOKEN; exact effects on REST/WebSocket sessions; cross-worker session ownership; behavior after network timeout on PUT; account-type eligibility and any additional permissions. The implementation must not infer success from the PUT response alone.

## Acceptance
- Authentication succeeds against DEMO host only.
- Account list is returned without any `CAP_ACCOUNT_ID` configuration.
- Initial active account is displayed but not implicitly selected.
- User-selected ID must be present in the discovered list.
- PUT switch followed by GET read-back confirms selected account.
- Unknown/disabled account and mismatched read-back fail closed.
- After idle expiry, explicit activation is required again.
- Logs contain no credentials or session tokens.
- Acceptance script performs discovery only and never changes the active account or submits orders.
- Multi-process session coordination remains a deployment gate.

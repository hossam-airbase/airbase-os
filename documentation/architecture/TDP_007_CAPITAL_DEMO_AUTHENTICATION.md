# TDP-007 — Capital.com DEMO Authentication and Account Discovery

## Status
Implementation branch: `work/tdp-007-capital-demo-auth`, based on PR #8 head. DEMO only. Draft acceptance; no broker credentials or live orders are part of this change.

## Context and boundaries
TDP-005 introduced an execution adapter that consumes already-established CST and X-SECURITY-TOKEN values. TDP-007 supplies the missing authentication boundary and verifies the intended account before downstream adapters receive session headers.

The provider does not place, amend, or close orders. OMS, durable risk reservations, kill-switch fences, lifecycle journal and broker confirmation remain separate controls.

## Design
- Immutable typed credentials, account and session records.
- Transport is injected for deterministic contract tests.
- Production transport pins every request to the official DEMO host.
- Session creation is serialized with an in-process reentrant lock. Concurrent callers share one successful session creation; this is not a distributed lock.
- Session reuse expires conservatively after nine minutes of provider-observed inactivity, ahead of Capital.com's documented ten-minute inactivity limit.
- Authentication requires both CST and X-SECURITY-TOKEN response headers.
- Active-account identity is verified independently with authenticated `GET /api/v1/session`, rather than assumed from the `POST /session` response.
- Discovery enumerates the broker-reported primary and sub-accounts through `GET /api/v1/accounts`, validates unique account IDs, and verifies the active account from authenticated `GET /api/v1/session`.
- No account is selected implicitly. An optional `CAP_ACCOUNT_ID` identifies the operator-selected account; it must resolve to exactly one ENABLED CFD account.
- Session headers are withheld until explicit account selection and validation succeed.
- Stable error codes avoid echoing credentials or response bodies.
- No automatic retry is performed on authentication or account discovery errors.

## Credential handling
Configure GitHub Environment `capital-demo-acceptance` secrets only after the reviewed workflow is in place:
- `CAP_API_KEY`
- `CAP_API_PASSWORD`
- `CAP_IDENTIFIER`

`CAP_ACCOUNT_ID` is optional for the first discovery run. The workflow lists all broker-reported accounts, including primary and sub-accounts, and identifies the currently active account. After reviewing that list, configure the chosen account ID as a protected environment variable and rerun to validate that exact account. Login identifier and account ID are distinct values.

Never store CST or X-SECURITY-TOKEN as long-lived GitHub secrets. They are ephemeral runtime session tokens. Never print credentials, tokens, authorization headers, or raw authentication response bodies.

## Failure modes and controls
| Failure | Required behavior |
|---|---|
| Missing credential | Fail at configuration boundary |
| HTTP/auth rejection | Stable sanitized error; no retry |
| Missing CST/token header | Fail closed |
| Active account mismatch | Refuse session |
| Malformed/duplicate account list | Refuse account discovery |
| Active account absent from account list | Refuse account discovery |
| No explicit account selection | Permit listing only; withhold verified execution session |
| Disabled or non-CFD selected account | Refuse account selection |
| Session idle threshold reached | Create a new DEMO session before the next operation |
| Mutation outcome ambiguous | Existing execution adapter retains unknown state; never auto-retry |

## Operational acceptance
1. Store DEMO credentials only in the protected GitHub Environment.
2. Run authentication/account-discovery workflow with no order submission permission and without `CAP_ACCOUNT_ID`.
3. Review the enumerated primary/sub-account IDs, types, statuses and currencies; confirm which account is active.
4. Set `CAP_ACCOUNT_ID` to the intended DEMO CFD account and rerun to validate exact account selection.
5. Confirm logs contain no credential or session-token material.
6. Verify wrong-account, disabled-account and non-CFD scenarios fail closed.
7. Keep `CAP_ALLOW_TRADING=false` until a separate supervised DEMO execution acceptance is approved.

### Automated session acceptance
- Missing CST or X-SECURITY-TOKEN: authentication fails closed.
- At the nine-minute provider-idle boundary: a fresh authentication is required before returning session headers.
- Before the idle boundary: the current session is reused.
- Eight concurrent callers: one authentication request is made and all callers receive the same established session.
- Account discovery: all primary/sub-accounts are enumerated; active account must appear in the list.
- Explicit selection: no account is silently chosen; selected `CAP_ACCOUNT_ID` must resolve to an ENABLED CFD account before headers are released.
- The concurrency guarantee is process-local. Multi-process session ownership remains a deployment blocker, not something this test claims to solve.

## Broker specification caveats
`VERIFY_AGAINST_BROKER_SPEC`: response header case/availability, account-switch behavior, inactivity semantics, session concurrency across processes, rate limits and any session renewal endpoint. The implementation serializes only within one process; multi-worker deployments must use a single session owner or a distributed lease before sharing session state.

## Security ADR
Decision: isolate authentication from execution and inject transport/session provider dependencies.
Trade-off: a synchronous in-process lock is simple and auditable for the current modular monolith, but it is not a distributed lock. Do not run multiple independent session owners for the same API key until deployment coordination is implemented.

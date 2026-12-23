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
- Discovery requires exactly one matching account with status ENABLED and accountType CFD.
- Session headers are withheld until account discovery succeeds.
- Stable error codes avoid echoing credentials or response bodies.
- No automatic retry is performed on authentication or account discovery errors.

## Credential handling
Configure GitHub Environment `capital-demo-acceptance` secrets only after the reviewed workflow is in place:
- `CAP_API_KEY`
- `CAP_API_PASSWORD`
- `CAP_IDENTIFIER`

Configure `CAP_ACCOUNT_ID` as a protected environment variable only after discovery has independently confirmed the intended DEMO account. Login identifier and account ID are distinct values.

Never store CST or X-SECURITY-TOKEN as long-lived GitHub secrets. They are ephemeral runtime session tokens. Never print credentials, tokens, authorization headers, or raw authentication response bodies.

## Failure modes and controls
| Failure | Required behavior |
|---|---|
| Missing credential | Fail at configuration boundary |
| HTTP/auth rejection | Stable sanitized error; no retry |
| Missing CST/token header | Fail closed |
| Active account mismatch | Refuse session |
| Missing/duplicate account | Refuse account discovery |
| Disabled or non-CFD account | Refuse account discovery |
| Session idle threshold reached | Create a new DEMO session before the next operation |
| Mutation outcome ambiguous | Existing execution adapter retains unknown state; never auto-retry |

## Operational acceptance
1. Store DEMO credentials only in the protected GitHub Environment.
2. Run authentication/account-discovery workflow with no order submission permission.
3. Confirm exact account ID, CFD account type, ENABLED status and currency.
4. Confirm logs contain no credential or session-token material.
5. Verify wrong-account, disabled-account and non-CFD scenarios fail closed.
6. Keep `CAP_ALLOW_TRADING=false` until a separate supervised DEMO execution acceptance is approved.

### Automated session acceptance
- Missing CST or X-SECURITY-TOKEN: authentication fails closed.
- At the nine-minute provider-idle boundary: a fresh authentication is required before returning session headers.
- Before the idle boundary: the current session is reused.
- Eight concurrent callers: one authentication request is made and all callers receive the same established session.
- Active-account verification: authentication response alone is insufficient; authenticated `GET /session` must return the configured account ID before headers are released.
- The concurrency guarantee is process-local. Multi-process session ownership remains a deployment blocker, not something this test claims to solve.

## Broker specification caveats
`VERIFY_AGAINST_BROKER_SPEC`: response header case/availability, account-switch behavior, inactivity semantics, session concurrency across processes, rate limits and any session renewal endpoint. The implementation serializes only within one process; multi-worker deployments must use a single session owner or a distributed lease before sharing session state.

## Security ADR
Decision: isolate authentication from execution and inject transport/session provider dependencies.
Trade-off: a synchronous in-process lock is simple and auditable for the current modular monolith, but it is not a distributed lock. Do not run multiple independent session owners for the same API key until deployment coordination is implemented.

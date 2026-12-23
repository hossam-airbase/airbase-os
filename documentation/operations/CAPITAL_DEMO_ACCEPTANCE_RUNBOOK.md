# Capital.com DEMO Acceptance Runbook

**Status:** Prepared; no real broker acceptance has been executed.
**Applies to:** TDP-005B adapter only.
**Environment:** Capital.com DEMO endpoint exclusively.
**LIVE:** Prohibited.

## 1. Safety assumptions and failure modes

- A successful HTTP response from `POST /positions` returns a `dealReference`; it does not prove that the position opened. A separate confirmation lookup is required.
- A timeout, connection reset or 5xx may occur after broker-side processing. The outcome is unknown; do not resubmit.
- Session tokens expire after ten minutes of inactivity. A 401 means the session is invalid; renew the session through a separately controlled authentication flow. Never replay the previous mutation.
- Account switching, hedging mode, instrument sizing, minimum trade size and margin are account- and instrument-specific.
- A whole-deal DELETE is not proof of partial reduce-only support. No partial close is authorized by this adapter.
- All unverified broker semantics remain `VERIFY_AGAINST_BROKER_SPEC`.

## 2. Official broker contract facts

Reviewed against the official Capital.com Public API on 2026-12-23:

- DEMO base URL: `https://demo-api-capital.backend-capital.com/`.
- `GET /session` exposes the active account identifier; `GET /accounts` lists account IDs, status, account type and currency.
- `GET /accounts/preferences` exposes `hedgingMode` and leverage preferences.
- `POST /positions` returns a `dealReference`; `GET /confirms/{dealReference}` returns status, dealStatus, dealId and affectedDeals.
- `GET /positions/{dealId}` returns the open position and market metadata; `DELETE /positions/{dealId}` closes the position.
- REST sessions are active for ten minutes after last use. The documented session creation limit is 1 request/second and 20 requests per 5 minutes per API key. General endpoint limit is 10 requests/second/user. Position creation is limited to 1,000 requests/hour/user.
- A DEMO account balance has a documented maximum of 100,000 (currency/account dependent).

Sources:
- https://open-api.capital.com/
- https://help.capital.com/hc/en-us/articles/39735999073554-How-can-I-get-CST-and-X-SECURITY-TOKEN-parameters

## 3. Preflight — no mutation

1. Create/use a dedicated Capital.com DEMO account; enable 2FA and generate a DEMO API key.
2. Store API key, custom password, CST and X-SECURITY-TOKEN only in a secrets manager or ephemeral secure runtime. Never paste secrets into chat, GitHub, test output or logs.
3. Establish a DEMO session using the official API flow.
4. Verify `GET /session` reports the intended active account ID.
5. Verify `GET /accounts` contains exactly one matching account with `status=ENABLED` and `accountType=CFD`.
6. Verify `GET /accounts/preferences` and record `hedgingMode`, leverage and account currency. Do not change preferences during acceptance.
7. Query market details for the chosen epic and capture min/max/step, decimal precision, market status, contract size, margin requirement, currency and trading hours. Bind the evidence to the instrument-rules configuration.
8. Confirm the instrument-rules configuration is explicitly allowlisted. Do not infer a step or size from a UI display.
9. Verify the adapter remains disabled until an operator starts the approved test window.

## 4. Controlled minimum-size DEMO test

This is a manual test with an operator watching the Capital.com platform and Airbase logs. Use the smallest broker-permitted size, with no leverage/preference changes.

1. Record account ID, environment, epic, market status, size rules, UTC start time and a unique Airbase test case ID.
2. Enable the adapter for this single controlled test window only. The adapter must remain unregistered with the generic outbox worker.
3. Submit exactly one market-position request.
4. Persist the returned `dealReference` as an unresolved submission. Do not classify it as accepted or filled.
5. Query the confirmation endpoint using that reference. Record `status`, `dealStatus`, `dealId`, `affectedDeals`, size, direction and price where supplied. The `CapitalDemoLifecycleReconciler` may apply only an explicit accepted/rejected result to the lifecycle journal; incomplete or multi-deal results remain unresolved.
6. Independently query the position list and single-position endpoint. Confirm account, deal identity, epic, direction and size.
7. If confirmation is rejected, record the broker rejection and verify no open position exists.
8. If confirmation is ambiguous or unavailable, stop. Keep the Airbase order unresolved and its risk reservation retained. Do not retry.
9. If accepted and the position identity is confirmed, request whole-deal close once.
10. If close response is ambiguous, do not repeat DELETE. Query broker positions/activity and reconcile under operator control.
11. Confirm the position is absent and activity/transaction history is consistent. Capture final account balance/equity and redacted evidence.
12. Disable the adapter and revoke/expire the temporary test session.

## 5. Acceptance evidence package

Store the following in a restricted evidence store, not in Git:
- sanitized request/response bodies with all secrets and personal identifiers redacted;
- API documentation revision/date;
- account/environment identity evidence (redacted account ID);
- instrument details and sizing-rule evidence;
- submission and confirmation references (redacted as required);
- position-before/after snapshots;
- close confirmation and activity/transaction reconciliation;
- timestamps, correlation IDs, operator, test outcome and deviations.

The Git repository may contain only a sanitized acceptance summary and evidence digest, never credentials or raw account statements.

## 6. Stop conditions

Immediately stop and keep the order unresolved if:
- active account ID does not exactly match the approved DEMO account;
- account status/type is not the expected enabled CFD account;
- market metadata or size rules are missing/stale;
- API returns timeout, connection error, 5xx or malformed/partial response after mutation;
- confirmation has no conclusive status/deal identity;
- broker position and Airbase state disagree;
- the position is unexpectedly absent, duplicated or has a different size/direction;
- the operator cannot verify final closure;
- any LIVE endpoint, LIVE account or LIVE credential is detected.

No automatic retry is permitted for ambiguous mutation outcomes.

## 7. Exit criteria

DEMO acceptance requires all of the following:
- CI green on the exact source commit;
- independent review of the sanitized evidence package;
- one confirmed open and one confirmed whole-deal close;
- broker/Airbase position and activity reconciliation;
- no duplicate orders, unresolved hidden positions or reservation leaks;
- restart/recovery verification;
- documented account/instrument scope and expiry of temporary credentials.

A successful DEMO test does not authorize LIVE. LIVE requires a separate broker-contract review, risk validation, legal/compliance review, security approval, operational monitoring, kill-switch drills and explicit human authorization.

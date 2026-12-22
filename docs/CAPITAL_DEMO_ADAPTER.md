# Capital.com DEMO adapter — specification and safety gates

**Status:** read-only implementation foundation; not approved for order dispatch or emergency close.

## Verified official API facts

Source: [Capital.com Public API](https://open-api.capital.com/), checked 2026-12-22.

- DEMO REST base: `https://demo-api-capital.backend-capital.com`.
- Session tokens are returned in `CST` and `X-SECURITY-TOKEN` headers; documented inactivity validity is 10 minutes.
- `GET /api/v1/session` returns the current `accountId`; `GET /api/v1/accounts` returns account IDs, status, account type and currency.
- `GET /api/v1/positions` returns open positions, including `dealId`, size, direction, level, currency, contract size and epic.
- `GET /api/v1/workingorders` returns currently open working orders.
- `GET /api/v1/history/activity` has a maximum one-day query window.
- `GET /api/v1/history/transactions` returns transaction records; sample fields include date, transaction type, note, reference, size, currency and status.
- `DELETE /api/v1/positions/{dealId}` is the documented position-close endpoint. It does not document a reduce-only flag, requested close quantity, or partial-close semantics.
- A successful order/position request is not sufficient confirmation; `GET /api/v1/confirms/{dealReference}` must be inspected, including `affectedDeals`.

## Adapter implementation boundary

`CapitalDemoTruthAdapter` pins the transport to the official DEMO host, checks the active account ID against the expected ID, verifies that the account is enabled, and retrieves positions, open working orders, activity and transaction windows.

It intentionally reports `orders_complete=False` and `fills_complete=False`. The public specification does not establish:
- a complete, cursor-consistent historical order snapshot;
- a complete fill ledger with immutable unique fill IDs and correction sequencing;
- a broker-supported client-order-ID lookup/idempotency contract;
- account-currency fill notional semantics for all instrument classes;
- a complete snapshot watermark spanning orders, fills and positions.

Therefore the adapter cannot yet be passed to `BrokerTruthReconciler` for settlement. That reconciler must reject incomplete snapshots and keep reservations held. No missing facts are inferred from activity descriptions or transaction references.

## Emergency close decision

The documented close endpoint is a deal-level DELETE. Do not translate an arbitrary partial reduction into this endpoint. The initial integration will only consider full close of a specific currently open deal, after re-reading and validating deal ID, account, direction and size. After a timeout or ambiguous response, do not repeat DELETE blindly: reconcile the open-position list and activity/transaction history; unresolved outcomes remain `PROTECTIVE_EXIT_UNKNOWN`.

Acceptance requires a controlled DEMO test covering:
1. Open a minimal-size DEMO position and verify the confirmation response and affected deal ID.
2. Capture the broker position and verify signed size/direction against the local position.
3. Invoke close for that exact deal ID once.
4. Verify the confirmation reference and poll broker positions until the deal is absent.
5. Confirm transaction/activity records and final account/position state.
6. Repeat the same close after the position is already flat and record the broker's exact response.
7. Simulate client timeout after request transmission; prove recovery does not create reverse exposure or issue a duplicate close.
8. Test hedging-mode and netting-mode behavior separately if both are supported.
9. Record raw redacted request/response fixtures, timestamps, account type, instrument epic, contract size, and test outcome.

Until those tests pass, close dispatch remains disabled. Capital.com documentation does not currently prove that its close operation is equivalent to an arbitrary reduce-only order.

## Operational constraints

- Never log CST, X-SECURITY-TOKEN, API key, or API-key password.
- Session expiry/401 must invalidate the in-memory session and force a fresh session flow; do not reuse stale tokens.
- Apply per-endpoint rate limiting and bounded retries. Do not retry non-idempotent mutations on timeout.
- Live host must be impossible to configure through this DEMO adapter.
- Account identity must be verified from broker session/account metadata, not UI labels.
- This adapter does not submit entries, amend stops, or close positions.

## Open production gates

- [ ] Choose and configure the production OIDC provider, issuer, audience, JWKS endpoint and account-grant claims.
- [ ] Implement a strongly consistent token/session revocation checker.
- [ ] Wire OIDC authorizer into API middleware and enforce RBAC before invoking `AuditedSafetyController`.
- [ ] Validate Capital account identity and DEMO environment against a real DEMO session.
- [ ] Obtain broker evidence for complete order/fill history and correction semantics, or maintain settlement as blocked.
- [ ] Run the controlled DEMO emergency-close acceptance procedure.
- [ ] Add alerting for incomplete broker truth, unknown protective exits and persistent reconciliation drift.

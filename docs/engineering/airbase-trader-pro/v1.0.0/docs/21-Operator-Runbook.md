# 21. Operator Runbook

This runbook is a proposed operational baseline. Exact UI labels and control paths must be aligned with the deployed version. Never infer that a feature exists because it appears here as a requirement.

## 21.1 Initial secure setup

1. Confirm application URL and environment; verify TLS and expected identity provider.
2. Create the operator identity and enable MFA.
3. Verify role/permissions. Do not grant administrative access to unattended agents.
4. Configure alert delivery and security notifications.
5. Add Capital.com credentials using the protected backend workflow; do not paste secrets into chat, issue trackers or source code.
6. Connect to DEMO only for first integration testing.
7. Run protected account discovery and select the intended DEMO account.
8. Verify the selected account from broker-returned metadata.
9. Discover instruments and review instrument precision, margin, trading hours and product rules.
10. Confirm the market feed displays bid/ask and freshness state; verify no synthetic price source.
11. Set conservative, explicit risk parameters and confirm their units and reset timezone.
12. Run SURVEILLANCE, then SIMULATION/PAPER as applicable before any DEMO order testing.

## 21.2 Daily startup

- Confirm current environment and selected broker account.
- Confirm platform version, commit/release identity and current mode.
- Confirm no active incident, global kill or unresolved reconciliation case.
- Start platform and wait through SYNCHRONIZING and VALIDATING.
- Verify account, working orders, deals and positions against broker state.
- Verify history sync gaps and quote freshness.
- Verify instrument metadata and risk policy versions.
- Verify active strategy versions and promotion state.
- Enter MONITORING/MANAGING first; authorize new trading separately.

## 21.3 Before enabling ASSISTED or AUTONOMOUS

- Confirm operator-selected account and environment server-side.
- Confirm mode and permitted broker write path.
- Confirm risk values, daily loss reset, drawdown basis, margin headroom and strategy budgets.
- Confirm strategy artifacts, test evidence and expiry.
- Confirm all instruments are allowed and metadata current.
- Confirm no stale feed, event backlog, UNKNOWN orders or reconciliation mismatch.
- Confirm kill switch reachable and alert delivery functioning.
- For ASSISTED, review and approve each canonical proposal; any plan change invalidates prior approval.
- For AUTONOMOUS, verify account-scoped standing authorization, strategy/version scope, risk limits and expiry.

## 21.4 Managing an active position

Review broker-confirmed quantity, average fill, bid/ask, stop/target protection state, margin and last broker sync. Review ITME thesis and action history. A protection request is not protection until broker acknowledgement and subsequent retrieval confirm it. Avoid manual broker-side changes without reconciling them in Airbase.

## 21.5 Responding to stale market data

- Stop new entries automatically; do not override manually.
- Confirm whether feed is delayed, stale, missing or invalid.
- Check broker session/WebSocket health and instrument subscription state.
- Attempt bounded reconnect and historical backfill.
- Verify sequence/timestamp continuity before marking FRESH.
- Reconcile any orders/positions affected during the gap.
- Resume entries only when readiness and policy gates pass.

## 21.6 Responding to broker disconnect or UNKNOWN order

- Block new entries and related duplicate submissions.
- Do not assume timeout means failure.
- Inspect order state in the broker platform/API through the approved read path.
- Reconnect using the controlled session process.
- Reconcile accounts, working orders, deals and positions.
- Resolve the UNKNOWN case with evidence; never resubmit solely because the UI shows no acknowledgement.
- Escalate if the broker cannot identify the outcome.

## 21.7 Kill switch

A kill switch blocks new entries and/or triggers the configured cancellation/flattening procedure. Confirm the exact switch scope (platform, portfolio, strategy or trade). Record reason and incident. A reset requires authorization, resolved cause, healthy dependencies and reconciliation; it is not an automatic reset after restart.

## 21.8 OFFLINE procedure

1. Inspect open positions, working orders and broker-confirmed protections.
2. Select MANAGE_ONLY when positions should continue receiving active ITME supervision.
3. If using protection handoff, verify every broker-hosted stop/limit individually and record evidence.
4. If FULL_OFFLINE is required, acknowledge that Airbase will cease active management and display remaining broker-side controls/risks.
5. Stop new entries, persist pending commands, handle working-order policy and confirm shutdown state.
6. On restart, synchronize and reconcile before resuming.

## 21.9 Credential rotation

Create replacement secret in secret manager, validate it in DEMO/staging first, deploy controlled secret reference update, restart/re-authenticate adapter, verify account binding, revoke old credential at broker and confirm sessions invalidated. Do not print credentials during any step.

## 21.10 Incident handling

For suspected unauthorized order, unexpected exposure, credential leak, data corruption or broken audit chain:

1. Stop new entries and activate appropriate kill scope.
2. Preserve logs, event IDs, broker references, current state snapshots and chain heads.
3. Reconcile directly against broker truth using protected read access.
4. Follow pre-approved position-risk action; do not improvise an aggressive liquidation without considering market/liquidity constraints.
5. Rotate compromised credentials and revoke authorizations as needed.
6. Open incident record, assign owner and maintain timeline.
7. Do not resume until root cause, evidence integrity and release conditions are reviewed.

## 21.11 Shutdown and end-of-session review

Reconcile all positions/orders and realized P&L. Review unprotected or externally modified positions. Disable new entries. Export mission debriefs and verify Black Box integrity. Run backup/health checks. Select MANAGE_ONLY or FULL_OFFLINE with explicit position treatment.

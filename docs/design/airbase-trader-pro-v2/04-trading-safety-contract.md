# 04 — Trading Safety Contract

## Authority boundaries
The presentation layer is not an execution authority. It may collect input, display data and submit typed commands to an application API. Authorization and risk services make deterministic decisions. Broker adapter submits only commands carrying valid authorization and idempotency metadata. Broker-confirmed state remains authoritative.

## Required flow
Workspace UI → Application API → Authorization Policy → Deterministic Risk Engine → Order Management → Broker Adapter → Broker → Reconciliation → Immutable Order/Position Ledger → UI projection.

AI Advisory Gateway may submit a structured proposal to the application API; it has no direct broker or authorization path.

## Invariants
1. No UI route may call broker endpoints directly.
2. No AI output may grant authority or mutate risk limits.
3. Account, environment and operating mode are explicit and independent.
4. Risk decision is server-side, deterministic, versioned and auditable.
5. Every submission carries idempotency and correlation identifiers.
6. Unknown broker outcomes enter reconciliation; never blindly resubmit.
7. Order, fill, position and balance state must be traceable to broker evidence.
8. Emergency stop and kill-switch behavior is server-enforced and observable.
9. Secrets never enter frontend bundles, browser storage or logs.
10. Synthetic prototype data cannot be promoted to production feeds.

## Order lifecycle
Draft → Proposal snapshot → Authorization decision → Risk decision → Submission → Broker acknowledgement → Reconciliation → Ledger projection. Rejection, timeout, partial fill, cancellation and unknown outcomes are explicit states. Corrections are append-only events; do not rewrite history.

## Release safety
This UX approval does not authorize LIVE. Before any real-capital release, separately evidence broker-spec compliance (VERIFY_AGAINST_BROKER_SPEC), account/environment isolation, secrets management, threat model, permission model, idempotency, immutable audit/replay, reconciliation, risk limits, kill switch, monitoring/alerting, backup/recovery, operational runbooks, controlled DEMO soak, independent test coverage and explicit owner sign-off. Any failed or unknown gate blocks LIVE.

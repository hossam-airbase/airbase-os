# 4. Operating Modes and Lifecycle

## 4.1 Three independent dimensions

The user interface and backend must never compress these concepts into a single status badge:

- **Trading operating mode:** which activity and write permissions are allowed.
- **Platform lifecycle state:** whether Airbase Trader Pro is starting, ready, managing or offline.
- **Broker account environment:** whether the connected broker account is DEMO or LIVE.

A platform can be READY in SURVEILLANCE while connected to a DEMO account; a LIVE account may be connected but execution disabled; or the platform may be MANAGING a broker position while blocking all new entries.

## 4.2 Five operational modes

| Mode | Data | Virtual ledger | Broker writes | Required controls |
|---|---|---:|---:|---|
| SURVEILLANCE | Live/authorized read-only feeds | No trade simulation required | Never | Read-only credentials/adapter policy; no OMS write route |
| SIMULATION | Recorded historical/replay data | Yes | Never | Deterministic replay clock and versioned fill/cost model |
| PAPER_OPERATIONS | Genuine live broker quotes | Yes | Never | Hard network/credential route denying broker write operations |
| ASSISTED | Live feed; DEMO or LIVE account per explicit setup | Optional for pre-trade | Only after explicit operator clearance per proposed action | Proposal preview, account/environment check, risk approval, one-time approval token |
| AUTONOMOUS | Live feed; DEMO or LIVE | Not used for broker execution | Only within explicitly granted standing policy | Owner-approved scope, limits, expiry, strategy promotion, continuous risk gate |

Manual operation is a user interaction and order-proposal workflow, not a sixth platform mode. The earlier mandate's Manual/Assisted/Autonomous language maps into the five-mode model as follows: manual control is available in SURVEILLANCE/PAPER for analysis and in ASSISTED for a specifically approved trade; autonomous operation is the governed AUTONOMOUS mode.

## 4.3 Mode enforcement

Mode enforcement must exist server-side at API, application service, OMS and broker-adapter boundaries. Hiding a button is not a security control. Mode transition commands require authenticated actor, role, step-up/MFA where appropriate, CSRF protection for browser mutation, explicit current mode and audit event.

- SIMULATION and PAPER_OPERATIONS adapters must implement a contract with no broker write capability, not merely a runtime boolean.
- ASSISTED approval is bound to one canonical trade-plan hash, account, instrument, side, size, price constraints and expiry. Any material change invalidates the approval.
- AUTONOMOUS authorization is scoped to account, instrument universe, strategies/versions, risk envelope and time. It is revocable; each individual trade still passes risk and reservation checks.
- No mode switch may bypass open-order reconciliation or risk checks.

## 4.4 Platform lifecycle state machine

Proposed states drawn from the Master Technical Specification:

`OFFLINE → STARTING → SYNCHRONIZING → VALIDATING → READY → MONITORING → MANAGING → TRADING`

Exceptional/support states: `STOPPING`, `DEGRADED`, `RECOVERING`.

State meaning:

- **OFFLINE:** platform workers and active market subscriptions are stopped; open broker positions may still exist and are no longer actively managed by this process unless a separate management service remains active.
- **STARTING:** load signed configuration, service identity, secrets references and persistent state.
- **SYNCHRONIZING:** obtain broker account/order/deal/position snapshots; sync market history incrementally from durable checkpoints.
- **VALIDATING:** verify account binding, instrument metadata, risk policies, freshness, event backlog, state checksums and reconciliation.
- **READY:** infrastructure healthy and read-only/controlled actions possible; no implied permission to enter trades.
- **MONITORING:** observe market/portfolio and generate analysis/proposals without new autonomous order writes.
- **MANAGING:** ITME supervises existing positions; entry gate remains disabled if manage-only posture is set.
- **TRADING:** new entries may be admitted only if mode, account authorization, risk and strategy promotion gates all pass.
- **STOPPING:** stop new entries first; drain or persist work, cancel only according to explicit policy and preserve reconciliation capability.
- **DEGRADED:** one or more critical dependencies are unhealthy; block new entries and apply the specified position-management policy.
- **RECOVERING:** restore services, replay events, re-sync state and reconcile before returning to READY/MANAGING/TRADING.

## 4.5 START procedure

1. Authenticate the operator and load environment-specific configuration.
2. Verify service versions, database reachability, schema version and clock health.
3. Retrieve secrets by reference; never print credential values.
4. Establish the selected broker environment/account session using the adapter.
5. Fetch broker account, working-order, deal and position state.
6. Synchronize missing market history from the last durable checkpoint; validate gaps and timestamps.
7. Restore mission/strategy/ITME state and pending reservations.
8. Reconcile broker state with internal projections; resolve or quarantine discrepancies.
9. Verify risk policy, authorization expiry and active kill-switch state.
10. Start permitted streams/workers and publish readiness evidence.
11. Enter MONITORING or MANAGING first. Enter TRADING only on a separate explicit authorization path.

A START command never silently grants LIVE trading permission.

## 4.6 OFFLINE and safe shutdown

Before OFFLINE, show the operator open positions, working orders, active missions, last broker sync and verified broker-hosted protections. Stop new entries immediately. Then choose a documented policy:

- **MANAGE_ONLY handoff:** keep the minimum ITME, broker connection and reconciliation workers active while disabling new entries. Preferred when positions remain open.
- **PROTECTION_HANDOFF:** verify broker-side stop/limit protection on each eligible position, document limitations and transfer responsibility to the broker where supported.
- **FULL_OFFLINE:** only after explicit risk warning/confirmation; stop market streams, strategies, indicators, AI jobs and schedulers. State clearly that active position management has ceased.

Broker-held stops may remain, but existence, accepted level, validity and behavior must be confirmed per order and account. Never assume that a platform stop is broker-hosted. Do not claim the platform can cancel or manage a position while offline.

## 4.7 Strategy lifecycle — 16-state proposal

The development plan calls for a 16-state governance lifecycle but does not fully define all labels. The following is a **PROPOSED** mapping requiring owner approval and implementation reconciliation:

1. DRAFT
2. VALIDATING
3. VALIDATION_FAILED
4. READY_FOR_BACKTEST
5. BACKTEST_RUNNING
6. BACKTEST_PASSED
7. WALK_FORWARD_RUNNING
8. WALK_FORWARD_PASSED
9. SIMULATION_ACTIVE
10. PAPER_READY
11. PAPER_ACTIVE
12. DEMO_READY
13. DEMO_ACTIVE
14. LIVE_READY
15. LIVE_ACTIVE
16. EMERGENCY_HALTED

Transitions are guarded. LIVE_READY requires approved evidence, explicit owner authorization, allowed account, risk envelope, release gate and immutable artifact hash. Emergency halt is reachable from any active state. Reinstatement requires incident review and revalidation; it is not an automatic transition.

## 4.8 Recovery invariants

- Unknown broker state blocks re-submission and new exposure.
- Existing positions remain visible even when strategy runtime is unavailable.
- ITME resumes from persisted state only after market/broker data freshness and broker reconciliation are verified.
- Reservations are reloaded and checked for expiry/commit/release; never recreate a reservation from assumptions.
- Event replay is deterministic and idempotent; corrected facts are appended, not silently rewritten.

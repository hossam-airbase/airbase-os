# 18. Implementation Roadmap and Continuity Plan

## 18.1 Delivery approach

Implement in dependency order. Do not build speculative strategy complexity before deterministic execution and safety foundations exist. Deliver small vertical slices with contract tests and observable outcomes. Keep the codebase modular; do not turn every conceptual wing/squadron into an independently deployed service.

## 18.2 Phase 0 — Baseline and repository protection

- Confirm repository URL, active branch, latest PR heads and commit ancestry.
- Protect `main`; require pull requests, CI and CODEOWNERS review for critical modules.
- Inventory current source, prototype and dependencies; identify already implemented components.
- Pin runtime/dependencies and create reproducible test environment.
- Record current CI truth and unresolved failures for the exact head commit.
- Establish ADR, requirements traceability, changelog and release artifact conventions.

**Exit:** exact repository head identified; branch protection and CI required; no unknown unreviewed critical PR merge.

## 18.3 Phase 1 — Deterministic core and persistence

- Domain models, decimal/clock conventions and schema versioning.
- PostgreSQL migrations, repository boundaries and audit/outbox/inbox.
- Platform lifecycle and operating-mode policy.
- Identity/RBAC adapter and service principals.
- Risk authority/reservation ledger and kill-switch persistence.
- OMS state machine, idempotency and UNKNOWN behavior.
- Black Box hash chain/correction events.

**Exit:** deterministic unit/property/integration tests and replayable events; no broker order writes.

## 18.4 Phase 2 — DEMO-only broker and protected workspace

- Deploy the DEMO-only API and operator workspace.
- Implement Capital.com authentication/session handling in DEMO.
- Protected broker account discovery; operator selection and backend verification.
- Instrument master discovery; market stream and history sync.
- Account snapshots, session health, broker capabilities and reconciliation.
- Verify no path from test/PAPER modes to broker write endpoints.

**Exit:** the operator-selected Capital.com DEMO account is confirmed by broker-returned state; read-only flows and recovery tests pass.

## 18.5 Phase 3 — DEMO execution lifecycle

- Only after Phase 2 passes: create order requests in DEMO with approved test limits.
- Complete create/amend/cancel/partial-fill/timeout/UNKNOWN/reconciliation flows.
- Verify ITME entry-to-exit lifecycle and broker-confirmed protection.
- Test global/per-strategy kill switches and reservation concurrency.

**Exit:** all DEMO execution invariants and fault tests pass.

## 18.6 Phase 4 — Research and strategy fleet

- Indicator/strategy registries and versioned SDK.
- Isolated Quant Studio sandbox.
- Backtest/replay, realistic cost model, walk-forward and validation reports.
- Paper Operations with live quotes and isolated virtual ledger.
- Strategy lifecycle/promotion gates and fleet telemetry.

**Exit:** strategy artifact, evidence and run can be reproduced; no path to LIVE without owner-approved gate.

## 18.7 Phase 5 — AI advisory

- Add ChatGPT and Gemini provider adapters under AI Gateway.
- Structured outputs, prompt/version governance, evidence references and evaluation set.
- Read-only platform tools, no execution tools.
- Test provider outage, refusal, malformed and adversarial outputs.

**Exit:** AI provider failures cannot affect critical trading path; all outputs are schema-validated and auditable.

## 18.8 Phase 6 — Operations hardening

- Monitoring/alerts, backup/restore, security tests, incident response.
- Load/fault tests with measured latency and queue capacity.
- Rehearse MANAGE_ONLY and FULL_OFFLINE, broker reconnect and disaster recovery.
- Close release blocker findings.

**Exit:** Gate E evidence package approved.

## 18.9 Phase 7 — LIVE readiness decision

- Verify production API, actual account, all instrument constraints and current broker spec.
- Owner approves numeric risk budget and authorized strategy universe.
- Verify LIVE authorization, environment segregation and secret path.
- Complete controlled canary plan, monitoring and roll-back/kill procedure.
- Release Gate F reviewed independently and signed off.

**Exit:** explicit owner decision. LIVE remains disabled if any requirement is unresolved.

## 18.10 Current continuity point

The source conversation's latest agreed engineering direction is to integrate dependencies in order, deploy a DEMO-only API/workspace, execute protected broker discovery and verify the operator-selected Capital.com account before progressing to execution capability. This package aligns with that handoff.

The uploaded `airbase-os-bootstrap.zip` is a 0.1.0 local prototype. Its README explicitly disclaims production readiness and real-money use. It has a minimal lifecycle, simulated broker, fail-closed risk check, SQLite adapter and idempotent order-intent slice; no Capital.com adapter, live authorization, full strategy runtime, production PostgreSQL or finished frontend is present. Six included unit tests passed in the inspected local environment. This is a local archive test result, not GitHub CI evidence.

## 18.11 Immediate next engineering actions

1. Verify exact current GitHub repository/head and PR/CI status before any merge; do not infer from prior summaries.
2. Preserve and protect current work with a known-green baseline commit and required CI.
3. Reconcile/implement dependency chain on the exact head; close only PRs proven obsolete or superseded, and only after reviewing diff/commit ancestry.
4. Complete DEMO-only API/workspace deployment with no live secret or order-write path.
5. Implement secure broker credential storage and DEMO account discovery; ask the operator to select the target account, then verify it again server-side.
6. Persist account/capability snapshot and test market read-only feed/history sync/reconciliation.
7. Proceed to DEMO order lifecycle only after these checks and test gate sign-off.

No asynchronous/background work is implied by this roadmap; each step must be executed and evidence produced in a current engineering session.

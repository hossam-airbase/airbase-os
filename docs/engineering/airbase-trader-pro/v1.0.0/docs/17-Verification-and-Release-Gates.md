# 17. Verification Strategy and Release Gates

## 17.1 Test pyramid

- Unit tests for financial arithmetic, validators, indicators, state machines, risk decisions and deterministic policy.
- Property-based tests for decimal sizing, rounding, state transitions, idempotency and invariants.
- Contract tests for Capital.com adapter, AI providers, identity and persistence boundaries.
- Integration tests for outbox/inbox, reservation transaction, OMS/EMS, ITME and reconciliation.
- Replay tests for deterministic reconstruction from event journal.
- End-to-end DEMO tests for account discovery, strategy proposal, risk, orders, fills and closures.
- Fault-injection tests for timeouts, duplicates, dropped events, stale data, session loss, process restarts and DB outage.
- Security tests for authorization bypass, credential access, sandbox isolation and AI prompt injection.
- Performance/load tests for quote throughput, concurrent strategies, queue backlog, order latency and risk transaction contention.

## 17.2 Critical invariants to test

1. SURVEILLANCE, SIMULATION and PAPER_OPERATIONS cannot invoke broker write endpoints.
2. A strategy cannot access broker credentials or call OMS directly.
3. ChatGPT/Gemini cannot submit/amend/cancel/close broker orders or mutate authorization/risk limits.
4. No trade is submitted without a fresh quote, valid instrument metadata, risk approval, unexpired reservation and correct account/mode authorization.
5. Same idempotency key never creates duplicate local order intent.
6. A broker timeout after send creates UNKNOWN and triggers reconciliation, not resubmission.
7. Repeated/reordered events do not double-apply fills or risk commits.
8. Risk reservations cannot over-allocate capacity under concurrency.
9. Partial fills update position/reservation/ITME correctly.
10. Broker state is reconciled before restart re-enables new exposure.
11. A LIVE account connection alone does not authorize LIVE order writes.
12. Authorization expiry/revocation blocks new entries without silently orphaning existing positions.
13. Hash-chain alteration is detected; correction events preserve original evidence.
14. Stale/missing/invalid price blocks entry and unsafe amendments.
15. OFFLINE state communicates and enforces actual management shutdown/handoff.

## 17.3 Suggested quality gates

- Type checks, lint/format and static analysis pass.
- All required tests pass on the exact commit.
- Database migration and rollback/recovery tests pass.
- Dependency, license, vulnerability and secret scans pass.
- No unresolved critical/high security issue in critical-path components.
- Broker conformance contract suite passes against DEMO.
- Deterministic replay and Black Box verification pass.
- Observability dashboards and critical alerts are operational.
- Backup restore and recovery rehearsal complete.
- Release artifact, SBOM, config version and commit SHA are recorded.

## 17.4 Release Gate A — Architecture and contracts

Approved domain map, ADRs, risk model, API contracts, event schema, account/environment model and failure behaviors. No broker writes enabled.

## 17.5 Release Gate B — Core deterministic platform

Identity, lifecycle, event journal/outbox, relational schema, configuration, market data contracts, risk engine, OMS state machine, idempotency and Black Box unit/integration tests.

## 17.6 Release Gate C — DEMO integration

Capital.com DEMO adapter conformance, protected account discovery, operator account selection, instrument discovery, live quote/historical sync, session recovery and reconciliation. DEMO write testing only after owner-approved test scope and risk controls.

## 17.7 Release Gate D — Strategy/ITME and research

Isolated strategy runtime, indicator/strategy libraries, backtesting, walk-forward, paper operations, ITME lifecycle, partial close/protective management and all critical invariants pass.

## 17.8 Release Gate E — Operational hardening

Security review, load/fault tests, backup/restore, dashboards, alerts, runbooks, access review, disaster recovery and operator training.

## 17.9 Release Gate F — LIVE activation

Requires all previous gates plus independent owner approval, verified LIVE account, exact environment isolation, approved numeric risk limits, strategy promotion evidence, explicit account-scoped live authorization, emergency stop procedure, small controlled rollout plan, live monitoring and post-release review. Gate F is not passed by this documentation package.

## 17.10 Evidence standard

For every gate, store exact Git commit SHA, CI run identifiers, test report, build/SBOM artifact, config hash, broker capability snapshot, signed owner approval (where required) and unresolved issue list. Do not say “green CI” unless a current run for the exact release commit is verified.

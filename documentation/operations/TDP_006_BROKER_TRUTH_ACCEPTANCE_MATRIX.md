# TDP-006 Broker Truth — Operator and QA Acceptance Matrix

**Status:** Prepared; not evidence of completed broker acceptance.  
**Scope:** Capital.com DEMO adapter, immutable fill ledger, position reconciliation and reservation settlement.

## Safety rules

- Use DEMO only. LIVE endpoints and credentials are prohibited.
- Never send credentials, session tokens, account statements or unredacted personal data to ChatGPT or GitHub.
- Never repeat an ambiguous broker mutation. Resolve it through broker lookup and supervised reconciliation.
- An API acknowledgement or `dealReference` is not a fill.
- A reservation remains held while the broker outcome or truth coverage is uncertain.

## A. Supervised broker operation

Follow `CAPITAL_DEMO_ACCEPTANCE_RUNBOOK.md` for preflight and a minimum-size open/confirm/whole-deal-close. Record only sanitized evidence in the repository:
- unique test case ID and tested commit SHA;
- DEMO account identity proof (redacted);
- epic and verified sizing metadata;
- submission reference and explicit confirmation result;
- broker position identity before close;
- explicit evidence of closure and absence from open positions;
- timestamps, correlation IDs, operator and deviations.

The operator must stop on any ambiguous result. No automatic retry is allowed.

## B. Broker truth adapter contract

The adapter may report `orders_complete`, `fills_complete`, or `positions_complete` as true only when the upstream API's pagination/window semantics prove full coverage for the requested scope. Empty data is not proof of completeness.

For each normalized fill require:
- account ID and DEMO environment;
- stable broker fill ID;
- stable Airbase client order ID mapping;
- instrument, direction, quantity, price, execution timestamp;
- commission and currency where provided;
- broker-authoritative account-currency notional;
- source endpoint/window/cursor evidence sufficient for audit.

If any required property is unavailable, mark the snapshot incomplete and do not settle reservations.

## C. Failure-injection scenarios

| ID | Injection point | Expected durable state |
|---|---|---|
| FT-01 | Broker request times out after possible acceptance | OMS unresolved; reservation held; no resubmit |
| FT-02 | Broker history endpoint omits a page | Snapshot incomplete; no settlement |
| FT-03 | Duplicate fill replay | One fill economic effect |
| FT-04 | Duplicate ID with altered economic payload | Settlement exception; alert |
| FT-05 | Process stops after fill ledger commit | Replay completes settlement exactly once |
| FT-06 | Process stops after reservation fill record | Replay does not duplicate reservation consumption |
| FT-07 | Process stops before position reconciliation | Reservation held |
| FT-08 | Position snapshot differs from local projection | DRIFT; reservation held |
| FT-09 | Terminal cancel races with late fill | No release until complete truth resolves race |
| FT-10 | Fill notional exceeds reserved amount | Non-releasable exception |
| FT-11 | Cross-account fill/order reference | Reject without mutation |
| FT-12 | Concurrent reconciliation workers | Version/lock fencing prevents double effects |
| FT-13 | VOID/REPLACE correction replay | Immutable correction; deterministic rebuilt projection |
| FT-14 | Correction chain exceeds supported model | Quarantine; no inferred ordering |

## D. Reconciliation acceptance

A passing test run must prove:
1. immutable fill rows and event facts;
2. duplicate-safe position projection;
3. settlement idempotency across independent commits;
4. terminal order and position-match prerequisites;
5. no release on incomplete, stale or mismatched truth;
6. restart convergence from durable records;
7. deterministic replay on a clean PostgreSQL database;
8. no LIVE path enabled.

## E. Evidence and release record

Attach test run IDs, exact source SHA, migration version, database engine/version, test count, skipped integration tests, fault-injection results and reviewer sign-off to the relevant PR.

Keep raw broker payloads and credentials outside Git. Commit only sanitized findings and a digest/reference to the restricted evidence store.

**Acceptance state:** Pending operator DEMO evidence and PostgreSQL fault-injection/concurrency proof.

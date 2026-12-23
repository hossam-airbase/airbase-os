# Airbase OS Engineering Baseline — 2026-12-23

**Status:** Verified repository snapshot; engineering audit record  
**Repository:** https://github.com/hossam-airbase/airbase-os  
**Audited head:** `c7657b12203d190b09c61ebc0c63298a1f4addcd` (`work/firebase-api-integration`)  
**Scope:** PRs #1–#6, dependency graph, CI evidence, review state, financial-ledger and risk-control readiness.

## 1. Executive result

The six implementation PRs form a strictly stacked dependency chain. All six are open, draft, and reported mergeable by GitHub at the audited snapshot. Each PR has a successful pull-request CI run. No PR has an approval review or inline review thread. Therefore, CI is green, but the stack is **not merge-approved** and the implementation is **not production-accepted**.

No existing branch or PR was rewritten by this audit. The next development branch is based on the exact audited PR #6 head.

## 2. PR inventory and dependency graph

| PR | Scope | Base → head | Head SHA | CI evidence | State |
|---|---|---|---|---|---|
| #1 | TDP-001 Phase 2: durable persistence, outbox and simulated OMS reconciliation | `main` → `work/tdp-001-phase-2` | `65a8f02bf4adaf23d54e2e076eaa7b81f638ed6e` | Python run `51117247897` — success | Open / draft |
| #2 | TDP-003: immutable fill ledger, positions and exposure reconciliation | #1 head → `work/tdp-003-position-ledger` | `f8b074351b9d64e19d9924b34a4b778eaf70e8a3` | Python run `51125489117` — success | Open / draft |
| #3 | TDP-004: deterministic risk, durable reservations and execution safety | #2 head → `work/tdp-004-risk-hardening` | `8eab28effc1483647e987e31f3b90d68ded0b0f6` | Python run `51150358045` — success | Open / draft |
| #4 | Firebase identity adapter and audited server-side grants | #3 head → `work/firebase-identity-adapter` | `5ac3e3b42c716b127368f27a11f94320b483e7c3` | Python run `51161736434` — success | Open / draft |
| #5 | Next.js Firebase sign-in and risk-first workspace | #4 head → `work/firebase-web-frontend` | `31fdd1a113028290a3502d8926cd4747069027db` | Python `51190110391`, Web `51190110509` — success | Open / draft |
| #6 | Firebase-authenticated ASGI API and Next.js proxy | #5 head → `work/firebase-api-integration` | `c7657b12203d190b09c61ebc0c63298a1f4addcd` | Python `51210544037`, Web `51210544024` — success | Open / draft |

Dependency chain:

```text
main
 └─ PR #1 TDP-001 persistence / simulated OMS
     └─ PR #2 TDP-003 ledger / immutable corrections
         └─ PR #3 TDP-004 risk / reservations / safety
             └─ PR #4 identity / audited grants
                 └─ PR #5 web workspace
                     └─ PR #6 authenticated API
                         └─ TDP-005 OMS and broker lifecycle (this branch)
```

**Merge rule:** preserve this order. Do not retarget later PRs directly to `main`, squash away required ancestry, or merge an upper layer before its parent is integrated and validated. Before each merge, refresh the PR base/head SHAs and rerun the full required checks against the resulting stack.

## 3. Review and CI findings

- All six PRs were fetched directly from GitHub on 2026-12-23.
- GitHub reported each as open, draft, and mergeable at the audit snapshot.
- The review API returned zero submitted reviews for PRs #1–#6.
- The review-thread API returned zero inline threads for PRs #1–#6.
- The six listed CI runs completed successfully. Their Python jobs included package installation and unit/PostgreSQL integration test commands. PR #5 and #6 also had Web CI jobs for type-check and production build.
- The earlier run `51121364780` was a failure on an older commit; it is historical evidence, not the current head validation. The later successful head runs do not erase it.
- Green CI establishes that configured checks passed on those commits. It does **not** prove broker-contract completeness, production configuration, risk acceptance, operational resilience, or real-money readiness.

## 4. Immutable ledger and replay audit

PR #2 adds:
- append-only broker fills and correction records;
- idempotent correction references scoped to account/environment;
- VOID and REPLACE correction actions without mutating the original fill;
- deterministic rebuilding of the affected position projection from fills, effective corrections and financing events;
- projection version increments;
- duplicate correction delivery as a no-op;
- PostgreSQL immutability triggers and migration DDL;
- unit and PostgreSQL integration test suites.

Known boundaries explicitly documented by the implementation:
- one effective correction per original fill; multi-stage correction chains and broker-specific correction ordering are not yet established;
- average-cost accounting is the initial projection;
- multiplier-aware notional, FX conversion and account-currency valuation are not inferred;
- broker truth remains authoritative.

**Audit disposition:** implementation and green CI verified; acceptance is partial. Before declaring financial-ledger acceptance, add/confirm tests for correction replay after restart, duplicate and out-of-order deliveries, VOID/REPLACE combinations, replay determinism across fresh databases, transaction rollback at each mutation boundary, and concurrent corrections against one instrument. Obtain broker evidence for correction identity/order before connecting a live feed.

## 5. Risk-engine audit

PR #3 contains substantial controls:
- deterministic pre-trade policy and risk-context checks;
- durable account/environment kill-switch state;
- atomic account-scoped exposure reservations;
- dispatch fences serialized with kill-switch activation;
- fill-backed reservation settlement states;
- protective-exit outbox and separate dispatch fence;
- append-only safety audit events and hash-chain verification;
- broker-truth reconciliation that rejects stale, scope-mismatched or incomplete snapshots.

Explicitly documented outstanding gates:
- PostgreSQL tests now cover concurrent account reservations, protective-dispatch fencing, durable kill-switch reads, safety-audit immutability, and restart/replay. The test suite is wired into the successful Python CI run. Additional settlement-transition concurrency and broader fault-injection/load acceptance remain open;
- authenticated production identity-provider integration and strong revocation checks;
- broker-authoritative fill/terminal-order orchestration into reservation settlement;
- complete broker snapshot and account-currency fill notional contract;
- broker-native reduce-only/close semantics and controlled DEMO acceptance;
- operational alerting, shutdown/watchdog and recovery drills;
- instrument-specific, correlation-aware portfolio and margin constraints.

**Audit disposition:** risk implementation exists and the configured PostgreSQL integration suite passes on the audited PR #3 head. The suite includes concurrent reservation-limit and protective-dispatch-fence tests; this is meaningful concurrency evidence, not a substitute for broader production load/fault-injection acceptance. The Capital.com adapter currently reports incomplete orders/fills, so it must not be used to settle reservations.

## 6. Identity, web and API audit

- PR #4 provides Firebase token verification and server-side account/environment grants, plus audited grant mutations. The production Firebase project, first-owner bootstrap, route wiring, database privileges and revocation behavior still require environment-specific acceptance.
- PR #5 provides the Next.js App Router workspace and Firebase sign-in. It explicitly represents broker/API services as disconnected until real backend routes exist; this is the correct non-fabricated state.
- PR #6 provides a runnable ASGI identity endpoint and same-origin Next.js proxy. It authenticates identity; it does not by itself grant trading permissions or connect to a broker.
- The API/authorization trust boundary must resolve account and environment from trusted server-side resource state, not client-provided fields.

## 7. Broker integration disposition

The current `CapitalDemoTruthAdapter` is read-only and pinned to the official DEMO host. It reads account, positions, working orders and bounded activity/transaction windows. It intentionally sets order/fill completeness to false.

The current public-contract evidence does not establish a complete, cursor-consistent order/fill snapshot, immutable unique fill identifiers with correction sequencing, broker-supported client-order idempotency/lookup, or account-currency fill notional for every instrument class.

The documented position-close operation is deal-level and does not establish arbitrary partial reduce-only semantics. Ambiguous close outcomes must not be retried blindly.

**Disposition:** DEMO read-only discovery only. Do not wire this adapter to settlement or dispatch until the missing broker contracts are verified and controlled DEMO evidence is captured. All unverified broker behavior is `VERIFY_AGAINST_BROKER_SPEC`.

## 8. Immediate engineering priorities

1. Complete formal review and merge planning for PRs #1–#6 without breaking the stack.
2. Close ledger replay acceptance gaps and risk PostgreSQL concurrency acceptance.
3. Define a canonical OMS order state machine and broker capability contract.
4. Implement broker order/fill lifecycle only behind capability flags and a DEMO-only boundary.
5. Add controlled DEMO contract tests for order confirmation, fills, partial fills, rejection, cancellation, disconnect, ambiguous acknowledgement and recovery.
6. Build strategy/indicator SDK and historical data/research runtime as isolated, non-executing components.
7. Keep LIVE order dispatch disabled until independent security, risk, broker and operational gates pass.

## 9. Safeguards

- Preserve all six existing PR branches and their ancestry.
- Do not place credentials, API keys, Firebase service-account JSON or account secrets in Git.
- Never log broker session tokens or authorization credentials.
- Use Decimal for money, quantities and prices; persist explicit currency and instrument metadata.
- Keep immutable source facts separate from rebuildable projections.
- Unknown broker outcomes retain reservations and remain unresolved.
- Strategy and AI components may emit intents/research outputs; only the independent risk gate and OMS may authorize/persist execution.
- A green CI run is not authorization to trade.

## 10. Audit limitations

This is a GitHub repository/PR/CI metadata and source-document audit. It is not a local clean-room checkout, a full independent execution of the test suite, a production infrastructure audit, a live Capital.com account verification, or a financial/legal certification. Those require separate evidence and controlled access.

## 11. Continuity record

The next branch was created from audited PR #6 head `c7657b12203d190b09c61ebc0c63298a1f4addcd` as `work/tdp-005-oms-broker-lifecycle`. The six prior PRs were not modified by this action.

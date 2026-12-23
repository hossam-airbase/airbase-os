# 22. Risk and Failure-Mode Register

Severity is qualitative until measurable operational baselines and owner-approved thresholds are recorded. `Critical` means potential unauthorized exposure, lost control of open positions, or incorrect broker state.

| ID | Failure mode | Severity | Detection | Immediate control / response | Recovery evidence |
|---|---|---|---|---|---|
| F-01 | Wrong account/environment selected | Critical | Broker account/environment mismatch | Block all writes; re-fetch account; isolate secret/session | Verified broker account snapshot and audit event |
| F-02 | LIVE credentials accidentally used in DEMO workflow or vice versa | Critical | Environment tag/secret path mismatch | Environment-bound secret identity; deny startup | Environment test and secret access audit |
| F-03 | Stale/invalid quote | Critical | Freshness/sequence/price validator | Block entry and unsafe amend; alert | Fresh feed + gap recovery evidence |
| F-04 | Instrument precision/contract metadata wrong | Critical | Metadata version/capability validation | Block order and sizing | Broker metadata refresh and conformance test |
| F-05 | Risk reservation race/double allocation | Critical | Constraint conflict / headroom overrun | Atomic DB reservation; deny second request | Concurrency test and ledger reconciliation |
| F-06 | Broker accepts order but response is lost | Critical | Submission timeout and UNKNOWN state | No retry; query/reconcile | Broker order/deal evidence |
| F-07 | Duplicate broker order | Critical | Duplicate IDs/similar order match | Idempotency + reconciliation gate | No duplicate exposure after replay test |
| F-08 | Partial fill not applied locally | High/Critical | Broker/local quantity mismatch | Block new linked exposure; reconcile fill ledger | Fill-by-fill account reconciliation |
| F-09 | Stop change requested but rejected | Critical | Broker rejection or missing protection on re-read | Mark protection not confirmed; fallback policy/alert | Broker-retrieved stop values |
| F-10 | ITME process stops with open position | Critical | Worker heartbeat / last evaluation age | Manage-only HA worker or explicit broker protection handoff | Restart/reconcile and position supervision proof |
| F-11 | Full OFFLINE misunderstood as broker protection | Critical | UI confirms offline while positions open | Mandatory warning and per-position protection status | Operator acknowledgement and broker verification |
| F-12 | AI hallucination or prompt injection | High | Evidence validation/schema/risk policy | Advisory-only; reject unsupported claims | Adversarial evaluation and audit trail |
| F-13 | Strategy sandbox escapes / accesses credentials | Critical | Network/host monitoring, secret audit | Isolated worker, no secrets/egress, terminate worker | Penetration/sandbox isolation test |
| F-14 | DB outage or corrupted state | Critical | DB health/consistency alarms | Block new entries; recover from backup/replay | Restore test and ledger reconciliation |
| F-15 | Event delivery duplicate/out of order | High | Inbox dedupe/sequence checks | Idempotent consumers and replay controls | Deterministic replay test |
| F-16 | Audit chain tampering/deletion | Critical | Hash verification/external checkpoint | Isolate evidence, preserve backups, incident response | Chain verification and restored anchor |
| F-17 | Broker rate limit exceeded | Medium/High | HTTP status, latency and throttle metrics | Central limiter, backoff/jitter, priority queue | Rate-limit conformance evidence |
| F-18 | Session expires mid-trade | High | Session age/auth failure | Block new orders; reconcile after reconnect; keep safe management path | Valid session and broker snapshot |
| F-19 | Time/clock skew | High | NTP/clock offset monitor | Block time-sensitive actions | Clock health and corrected event timing |
| F-20 | Manual/external broker activity | High | Reconciliation detects unknown state | Classify external position/order; block unsafe automation | Resolved external activity case |
| F-21 | Misconfigured risk threshold | Critical | Config schema/invariant review | Require approval, version, change diff and staged activation | Config hash and risk regression tests |
| F-22 | Frontend shows stale state as live | High | Snapshot age/sequence gap | Show freshness; resync; no UI-only authorization | End-to-end UI consistency test |
| F-23 | Dependency supply-chain compromise | Critical | SBOM/vulnerability/signature scan | Pin and quarantine artifact; revoke release | Signed rebuild and scan report |
| F-24 | Backup not restorable | Critical | Restore rehearsal | Block release until restore proven | Successful isolated restore evidence |
| F-25 | Broker/account API semantics change | High/Critical | Contract test failure, release note review | Disable impacted capability; update adapter | New conformance suite and capability snapshot |
| F-26 | Numeric precision/rounding defect | Critical | Property tests, reconciliation mismatch | Decimal arithmetic; round down to valid size | Exact arithmetic test report |

## 22.1 Risk acceptance

No critical risk can be silently accepted for LIVE. Any exception requires an explicit owner-signed ADR/risk acceptance with scope, expiry, compensating controls and rollback plan. An open-ended waiver is not valid.

## 22.2 Operational leading indicators

Monitor counts/age for UNKNOWN orders, unreconciled positions, unconfirmed stops, stale quotes, expired authorizations, pending reservations, event backlog, strategy worker failures and broker reconnect loops. Alert severity escalates as age/headroom approaches the owner-approved threshold.

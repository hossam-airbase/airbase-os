# 23. Requirements Traceability Matrix

This matrix connects the source requirements to consolidated documents and verifiable evidence. It is a verification plan, not evidence that each requirement is already implemented.

| Requirement ID | Source theme | Requirement summary | Document(s) | Verification evidence |
|---|---|---|---|---|
| REQ-001 | Master mandate / product vision | Platform is an autonomous financial operations platform, not a single bot | 01, 02, 03 | Domain/context architecture review |
| REQ-002 | Approved architecture | Seven technical domains govern system design | 02, 03 | Domain ownership and interface review |
| REQ-003 | Full-system plan | Four-hub cockpit | 15 | UX navigation and acceptance walkthrough |
| REQ-004 | Product workshop | Six wings / twenty squadrons as organizational overlay | 03, 19 | Ownership map; no forced service proliferation |
| REQ-005 | Master mandate | Complete lifecycle ITME | 07 | Replay and DEMO position lifecycle tests |
| REQ-006 | Broker integration | Capital.com first broker via adapter | 05 | Adapter contract suite |
| REQ-007 | Product scope | Candidate CFD instrument categories, account-specific discovery | 05, 10 | Instrument capability snapshot per account |
| REQ-008 | Master mandate | Future multi-broker adapters | 05 | Provider port contract conformance |
| REQ-009 | AI integration | Initial ChatGPT and Gemini support | 13 | Provider contract/evaluation tests |
| REQ-010 | AI guardrails | AI cannot bypass deterministic risk or place orders | 08, 13, 14 | Permission/network denial tests |
| REQ-011 | Market data | No synthetic quotes in production/paper | 10, 17 | Source lineage and Paper write-isolation tests |
| REQ-012 | Operating model | Five distinct operating modes | 04, 15 | Server-side mode-write matrix test |
| REQ-013 | Lifecycle addendum | Start/offline/sync/recovery states | 04, 16, 21 | Restart/offline/handoff test |
| REQ-014 | Live authorization addendum | Credentials do not automatically authorize LIVE | 08, 17 | Account-bound authorization test |
| REQ-015 | Risk | Four-level risk authority | 08 | Layered risk rejection tests |
| REQ-016 | Development plan | Atomic capacity reservations | 08 | Concurrent reservation test |
| REQ-017 | Execution reliability | Durable intent, idempotency, UNKNOWN state, no blind retry | 09 | Timeout/fault-injection tests |
| REQ-018 | Broker truth | Broker state authoritative and reconciled | 05, 09, 11 | Snapshot mismatch and recovery tests |
| REQ-019 | Black Box | Tamper-evident trade reconstruction | 11 | Hash-chain verification/replay test |
| REQ-020 | Quant libraries | Reusable versioned indicators and strategies | 06 | Reproducible component/version tests |
| REQ-021 | Quant studio | Isolated user code environment | 06, 14 | Sandbox network/secret/escape tests |
| REQ-022 | Research | Backtest, costs, walk-forward, paper and DEMO gates | 06, 17 | Reproducible research artifacts |
| REQ-023 | Capital protection | Explicit sizing, exposure, drawdown and kill controls | 08 | Risk property tests and kill-switch E2E |
| REQ-024 | Operator UI | Distinct signal/order/fill alerts | 15 | Notification/audio acceptance tests |
| REQ-025 | Observability | Metrics/logs/traces and operational alarms | 16 | Alert simulations and dashboard review |
| REQ-026 | Security | Secret isolation and least privilege | 14 | Secret scan and penetration test |
| REQ-027 | Recovery | Startup reconciliation before enabling entries | 04, 09, 16 | Restart with open position/order test |
| REQ-028 | Release | LIVE gate separate from DEMO validation | 17, 18 | Signed Gate F evidence package |
| REQ-029 | Engineering governance | ADRs and traceability maintained | 00, 19, 23 | PR check and documentation review |
| REQ-030 | Reverse engineering | Study mature projects and adapt patterns with license controls | 20 | Research record and license scan |

## 23.1 Requirement status fields recommended for the issue tracker

Track each requirement with: `requirement_id`, owner, source reference, implementation PR/commit, test IDs, current status (`NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED`, `VERIFIED`, `ACCEPTED`, `DEFERRED`), evidence URI/hash, residual risk and release gate. Do not mark VERIFIED from code inspection alone where a runtime/broker test is required.

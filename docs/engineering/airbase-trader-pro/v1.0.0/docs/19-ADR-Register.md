# 19. Architecture Decision Record Register

This is the consolidated ADR register. Decisions labelled **PROPOSED** require owner approval; approved source-baseline decisions are identified separately. Detailed ADR files can be split out when a decision is accepted.

| ADR | Title | Status | Decision / rationale |
|---|---|---|---|
| ADR-001 | Seven architectural domains | APPROVED BASELINE | Retain the seven domains from the approved High-Level System Architecture. |
| ADR-002 | Four operational cockpit hubs | APPROVED BASELINE | Use Command, Intelligence, Fleet and Defense as UX navigation, not a new service decomposition. |
| ADR-003 | Wings/squadrons are organizational abstractions | APPROVED SOURCE POSITION | Six wings/twenty squadrons remain a proposed ownership taxonomy, not physical deployment units. |
| ADR-004 | Modular monolith first | PROPOSED / STRONGLY RECOMMENDED | Typed bounded contexts and event contracts; extract services only where measured need justifies it. |
| ADR-005 | Deterministic risk independent of AI | APPROVED BASELINE | AI cannot bypass risk, order, authorization or account controls. |
| ADR-006 | Five operating modes | APPROVED SOURCE BASELINE | SURVEILLANCE, SIMULATION, PAPER_OPERATIONS, ASSISTED, AUTONOMOUS; reconcile legacy three-mode labels as interactions. |
| ADR-007 | Account environment independent from mode | PROPOSED | DEMO/LIVE is orthogonal; server-side policy binds actual environment. |
| ADR-008 | Broker state is authoritative | APPROVED SOURCE BASELINE | Internal order/position state is a reconciled projection. |
| ADR-009 | OMS UNKNOWN state and no blind retry | APPROVED SOURCE BASELINE | Any uncertain submission is reconciled before retry. |
| ADR-010 | Atomic risk reservations | APPROVED DEVELOPMENT PLAN | Reserve capacity atomically against canonical plan hash before broker submission. |
| ADR-011 | Append-only Black Box and corrections | APPROVED/REQUIRED | Corrections append; historical events are not silently mutated. |
| ADR-012 | ChatGPT and Gemini via AI Gateway | APPROVED INITIAL REQUIREMENT | Provider adapters are interchangeable; advisory-only permissions. |
| ADR-013 | PostgreSQL as transactional store | TARGET BASELINE | Cloud SQL PostgreSQL in development plan; actual provider/provisioning must be verified. |
| ADR-014 | Firebase/OIDC identity abstraction | PROPOSED | Firebase Auth named in plan, but keep OIDC boundary until actual provider is confirmed. |
| ADR-015 | Python-first backend; Rust only for measured hot paths | PROPOSED BASELINE | Quant ecosystem and backend cohesion outweigh premature native rewrite. |
| ADR-016 | Frontend build framework selection | PENDING | Master Technical Specification names Next.js; Product Vision proposes Vite/React. Inspect current repo and decide using ADR comparison before changing framework. |
| ADR-017 | Indicator and strategy library | APPROVED SOURCE REQUIREMENT | Reusable, versioned, testable libraries and isolated user-code execution. |
| ADR-018 | Separate development environment from trading runtime | APPROVED SOURCE REQUIREMENT | A code edit cannot mutate the artifact managing an open live position. |
| ADR-019 | Lifecycle OFFLINE behavior | APPROVED SOURCE REQUIREMENT | OFFLINE stops platform operations; broker-held positions may remain and are not managed unless handoff/manager remains active. |
| ADR-020 | Live credentials do not authorize execution | APPROVED SOURCE REQUIREMENT | Separate explicit account-bound authorization and conspicuous real-money confirmation. |
| ADR-021 | Paper Operations uses genuine quotes | APPROVED DEVELOPMENT PLAN | Live broker prices + virtual ledger; broker order-write methods inaccessible. |
| ADR-022 | SIMULATION uses historical/replay data | APPROVED DEVELOPMENT PLAN | Reproducible history and execution model; no synthetic live quotes. |
| ADR-023 | Strategy 16-state lifecycle labels | PENDING OWNER APPROVAL | Source calls for 16 states but only partially enumerates; proposed list in doc 04. |
| ADR-024 | Risk hierarchy naming | APPROVED RECONCILIATION | Normalize as Platform/System, Portfolio/Account, Strategy/Mission, Trade/Order. |
| ADR-025 | Broker adapter capability manifest | PROPOSED | Instrument/order support discovered and verified per broker account/product. |
| ADR-026 | Time-series engine choice | PENDING | Compare PostgreSQL partitioning/Timescale against workload; avoid additional datastore until measured. |
| ADR-027 | Event transport | PROPOSED | Start with in-process bus + transactional DB outbox; assess NATS/Kafka later. |
| ADR-028 | Rust for hot paths | PENDING | Require profiling benchmark and maintenance/security review first. |
| ADR-029 | Live activation gate | APPROVED SOURCE REQUIREMENT | Gate F requires all prior gates, broker conformance, account verification, risk approval and owner sign-off. |
| ADR-030 | MANAGE_ONLY shutdown posture | PROPOSED / SAFETY DEFAULT | Prefer maintaining ITME/reconciliation for open positions while stopping new entries. |

## ADR template

For each new or revised ADR record:

- **ID / title / date / owner / status**
- **Context and problem statement**
- **Options considered**
- **Decision and rationale**
- **Consequences and trade-offs**
- **Security / financial-risk implications**
- **Performance / operability implications**
- **Affected domain contracts, schema and APIs**
- **Migration / rollout / rollback plan**
- **Validation evidence and approver**

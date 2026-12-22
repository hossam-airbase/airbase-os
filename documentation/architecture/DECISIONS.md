# Initial Architecture Decisions

- Begin as a modular monolith with explicit bounded contexts and ports/adapters.
- Strategies propose trade intents; independent risk controls authorize or reject; OMS submits; broker confirms.
- Broker state is authoritative for actual orders, fills, positions and account status.
- Seven-business-day live entry authorization is independent of open-position management authority.
- Simulated broker first; Capital.com adapter only after current broker contracts are verified.
- PostgreSQL is the production system-of-record target; SQLite is a local bootstrap adapter.
- AI may support research and analysis but cannot bypass deterministic risk controls.
- Public collaboration is encouraged; core safety decisions are documented and reviewed without unnecessary process barriers.

## ADR-002 — Durable order acceptance and transactional outbox

- **Status:** Proposed in PR #1; simulated execution only.
- Persist order acceptance and `OrderSubmissionRequested` in one database transaction.
- Scope idempotency to account, environment and client key; reject payload drift using a canonical SHA-256 digest.
- PostgreSQL unique constraints are the concurrency arbiter; SQLite is used for fast local tests.
- An ambiguous broker response becomes `SUBMISSION_UNKNOWN`; reconcile by stable client order reference before considering any further action.
- The simulator is idempotent by internal order UUID. A real broker's client-reference semantics must be verified before adapter implementation.
- Follow-on: leased multi-worker outbox dispatcher, durable simulator, and broker contract tests.

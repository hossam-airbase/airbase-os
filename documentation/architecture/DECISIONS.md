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

## ADR-003 — Leased at-least-once outbox dispatch

- **Status:** Proposed in PR #1; simulator only.
- Workers claim due events with PostgreSQL row-level `FOR UPDATE SKIP LOCKED` and a finite lease.
- Each claim receives a lease token. Acknowledgement and order-status transition are one transaction conditional on that token.
- Worker failures release the lease and schedule bounded exponential retry; process termination leaves the lease to expire naturally.
- The simulated broker persists unique client-order IDs, so a replay after a crash returns the original simulated order.
- Delivery is at-least-once. No exactly-once guarantee is asserted across a database and an external broker.


- Web foundation: Next.js App Router + React + TypeScript in `apps/web`; Firebase client SDK is modular and configured for memory-only auth persistence. Browser identity is not trading authority. A persistent server-managed session cookie requires a separate CSRF/revocation review.
- Web UX: risk-first workstation hierarchy with explicit disconnected/degraded states, responsive navigation, accessible focus/reduced-motion behavior, and no fabricated account/performance data.
\n- API identity integration: `AirbaseApiApplication` exposes a minimal `/api/v1/identity/me` endpoint that verifies Firebase bearer tokens without granting account permissions. Next.js proxies `/api/*` to server-only `AIRBASE_API_ORIGIN`; browser tokens are not persisted and are never sent to a cross-origin API destination directly.\n
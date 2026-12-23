# ADR-007 — Isolated Capital.com Session and User-Selected Account Provider

- Status: Proposed for review
- Context: execution and truth adapters previously consumed externally supplied session tokens, leaving authentication and account discovery outside the application boundary. The product requires users to select among the broker accounts returned after authentication.
- Decision: introduce an injected environment-pinned session provider. The current implementation is DEMO-only. It owns authentication, runtime token extraction, conservative idle expiry, account discovery and explicit account activation. It has no order-submission API.
- Account workflow: authenticate; enumerate `GET /accounts`; display all returned accounts; await explicit user selection; invoke `PUT /session` with the selected account ID; verify using `GET /session`; only then release account-scoped headers. No `CAP_ACCOUNT_ID` configuration and no implicit selection.
- Security: credentials are immutable inputs; session tokens remain runtime-only; errors are sanitized; DEMO and LIVE endpoints/credentials remain isolated.
- Concurrency: serialize session and account activation within one process. Multi-process deployments require a single session owner or distributed lease.
- Consequences: deterministic mocked contract tests; explicit account scope before downstream use; deployment must supply protected credentials and environment approvals. Session expiry invalidates prior account activation and requires explicit reactivation.
- Rejected: adding authentication directly to the execution adapter, because it couples identity/session lifecycle to order mutation and encourages unsafe retries; selecting the broker's initial active account automatically, because that is not explicit user intent.
- Broker contract: Capital.com documents `GET /accounts`, `GET /session`, and `PUT /session` for active-account switching. Verify response token rotation, switch timeout recovery, and WebSocket subscription effects before production rollout.

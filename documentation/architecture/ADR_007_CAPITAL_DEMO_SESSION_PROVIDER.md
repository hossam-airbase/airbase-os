# ADR-007 — Isolated Capital.com DEMO Session Provider

- Status: Proposed for review
- Context: execution and truth adapters previously consumed externally supplied session tokens, leaving authentication and account discovery outside the application boundary.
- Decision: introduce an injected DEMO-only session provider. It owns authentication, session-token extraction, conservative idle expiry, and exact account verification. It has no order-submission API.
- Security: credentials are immutable inputs; session tokens remain runtime-only; errors are sanitized; endpoint host is pinned to DEMO.
- Concurrency: serialize session creation within one process. Multi-process deployments require a single session owner or distributed lease.
- Consequences: deterministic mocked contract tests; account scope is established before downstream use; deployment must supply protected credentials and environment approvals.
- Rejected: adding authentication directly to the execution adapter, because it couples identity/session lifecycle to order mutation and encourages unsafe retries.

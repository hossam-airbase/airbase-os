# ADR-009 — Supervised DEMO hosting profile

- **Status:** Accepted for supervised DEMO acceptance only
- **Date:** 2026-12-23
- **Decision owners:** Airbase engineering
- **Related:** TDP-007, TDP-007A, `docs/API_DEPLOYMENT.md`

## Context

Airbase now has a Firebase-authenticated web workspace and a Capital.com DEMO account connection API. The operator needs a reachable HTTPS endpoint to validate authentication, account discovery and explicit account activation. A hosting profile must be available without prematurely introducing a managed database, Redis, microservices or a paid production footprint.

The current API deliberately stores broker credentials and ephemeral broker session tokens in process memory. It therefore cannot safely run multiple workers or replicas. Any hosting choice must preserve that invariant and make its operational limitations visible.

## Decision

Use a Render Blueprint with two free-tier web services for supervised acceptance:
- `airbase-api-demo`: Python ASGI API, one process/instance.
- `airbase-web-demo`: Next.js workspace, server-side API proxy.

The blueprint disables automatic deploys. The API pins `CAP_ENV=demo`, `CAP_ALLOW_TRADING=false`, and `AIRBASE_API_WORKERS=1`. Firebase Admin credentials are mounted as a protected runtime Secret File, never included in source or build arguments. The web service uses public Firebase Web App configuration and a server-only HTTPS `AIRBASE_API_ORIGIN`.

## Trade-offs

Benefits:
- Fastest low-cost route to a real HTTPS endpoint for operator-driven DEMO acceptance.
- No database is required for the account-discovery/session vertical slice.
- The API's one-worker restriction is explicit and enforced by its launcher.
- Both services can be managed from a repository-backed Blueprint.

Costs and limitations:
- Free services may sleep after inactivity and have cold starts.
- Process restarts, deploys and sleep destroy broker sessions; operator must reauthenticate.
- The hosting tier is not an availability commitment and is unsuitable for unattended trade management.
- Provider-specific secret-file and runtime identity configuration requires manual dashboard steps.
- This does not establish regulatory, security or production readiness.

## Alternatives considered

1. **GitHub Pages:** rejected because it cannot host the Python ASGI API or server-side Next.js proxy.
2. **Static-only frontend hosting:** rejected for the current server-side rewrite and API integration.
3. **Multi-replica managed application hosting:** rejected until a KMS-backed shared credential/session vault and distributed session fencing exist.
4. **Local-only API:** useful for development but cannot validate hosted HTTPS/Firebase authorized-domain behavior or operator acceptance from a remote workspace.

## Security and operational requirements

- No LIVE broker hostname, LIVE credentials, order route or order authorization in this deployment.
- Do not expose the API on plaintext HTTP.
- Do not add a PostgreSQL credential/session table containing plaintext broker secrets.
- Keep Firebase Admin service identity least-privilege; prefer keyless workload identity if supported.
- Treat account-switch timeout/reset as ambiguous; never blindly retry the mutation.
- Log only sanitized state and masked account identifiers.
- Alerting, durable credential storage, distributed locking, audit/revocation and disaster recovery are production blockers.

## Exit criteria

This ADR's profile is retired before:
- enabling horizontal scaling or more than one API process;
- storing long-lived broker credentials beyond the supervised process;
- running unattended order/position management;
- enabling LIVE broker authentication or execution.

The replacement architecture must provide KMS-backed envelope encryption, tenant-scoped credential ownership, distributed session generation fencing, per-account locks, durable audit and operational recovery tests.

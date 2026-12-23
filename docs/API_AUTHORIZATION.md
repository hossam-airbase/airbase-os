# API authentication and operator-grant administration

**Status:** framework-neutral ASGI middleware and audited grant controller implemented. Production route wiring, database-role provisioning, first-owner bootstrap execution, real Firebase sign-in acceptance, and persistent browser-session design remain deployment gates. The development Firebase project and Web App are provisioned.

## Identity endpoint\n\n`GET /api/v1/identity/me` accepts a Firebase ID token in the Bearer header, verifies it with the configured Firebase verifier, and returns only `subject`, `issuer`, `auth_time`, `authenticated=true`, and `authorization=not_evaluated`. It does not return email, token contents, custom claims, account IDs or permissions. It is an identity proof endpoint, not an authorization endpoint.\n\nThe web app calls it through the same-origin Next.js `/api/*` proxy. Configure server-only `AIRBASE_API_ORIGIN`; it must be HTTPS outside local development. Browser requests do not persist tokens or use ambient cookies.\n\n## Request authentication flow

```text
HTTP request
  -> protected route prefix
  -> application route-policy resolver
  -> Authorization: Bearer <Firebase ID token>
  -> Firebase Admin verifies signature / issuer / audience / expiry / revocation
  -> Airbase checks exact operator grant:
       issuer + subject + permission + broker account + DEMO/LIVE
  -> authenticated principal attached to ASGI scope state
  -> endpoint
  -> deterministic risk engine remains independent
```

The middleware is framework-neutral ASGI and adds no mandatory web-framework dependency. The host API must mount it around protected routes and provide a route-policy resolver. The current Next.js frontend obtains Firebase ID tokens in memory and sends them as Bearer tokens; it does not persist them in browser storage. That resolver must derive the target account and environment from a validated route/resource lookup. It must never accept account ownership or environment as authoritative merely because the client supplied JSON fields.

## Middleware behavior

- Routes outside configured protected prefixes pass through unchanged.
- Protected routes with missing/invalid Bearer authentication are rejected.
- A protected route without a resolved policy fails closed with 503.
- Authentication/authorization denial returns 403; missing credentials returns 401.
- On success, the verified AuthenticatedOperator and resolved account/environment/permission are attached to ASGI scope state.
- Authorization database and provider failures never fall back to anonymous access.
- Responses are non-cacheable.

The application must explicitly configure protected prefixes and policy mappings. Do not use a permissive catch-all resolver.

## Audited grant administration

AuditedOperatorGrantController supports:
- create_grant: requires `identity.grant.create` for the exact target account/environment;
- revoke_grant: requires `identity.grant.revoke` for the exact target account/environment;
- duplicate active grants are rejected;
- revocation is scoped by grant ID + account + environment;
- grant mutation and append-only audit event are committed in the same database transaction;
- each audit event records the verified actor, issuer, session epoch, reason, timestamp, sequence and previous hash;
- the account lock serializes grant/audit sequence allocation with other safety events.

A failed audit insert rolls back the grant mutation. A failed authorization prevents any mutation. Revoke does not erase grant history; it sets active=false and revoked_at.

## Bootstrap trust root

The first grant administrator cannot be created through the ordinary grant controller because no administrator grant exists yet. Bootstrap is implemented by FirstAdminBootstrap and must be run only as a deployment command, never mounted as an API route:
1. An operator with Google Cloud/Firebase project-owner rights provisions the isolated development project.
2. A trusted deployment operator verifies the first Firebase identity out-of-band.
3. Supply a high-entropy one-time secret through a protected deployment secret channel; minimum 32 characters. Never commit it or log it.
4. The bootstrap verifies the Firebase token and exact configured project, then atomically inserts four account-scoped grants (identity grant create/revoke and kill-switch activate/deactivate) and four immutable audit events.
5. A singleton database marker makes bootstrap one-time, including after all grants are later revoked. Failed transactions roll back the marker and all grants.
6. The bootstrap path is never exposed as an HTTP route.

The first owner is scoped to the explicitly supplied account and environment. Bootstrap does not grant order placement, LIVE entry authorization, or position-management authority. Do not hand-edit grant rows without immutable audit records.

## Database privileges

Use separate PostgreSQL roles. Illustrative grants (adapt schema/database role names to deployment):
- `airbase_api`: SELECT on identity_operator_grants and risk_safety_audit_events; no grant writes and no audit mutation.
- `airbase_identity_admin`: SELECT/INSERT/UPDATE on identity_operator_grants, SELECT on account locks, INSERT on audit events; no UPDATE/DELETE/TRUNCATE on audit events.
- Migration owner: schema migrations only; never use this owner as the runtime API role.

The immutable audit trigger is defense in depth, not a substitute for role separation. Revoke broad inherited privileges and verify effective grants in deployment tests. Audit export to an independently controlled destination is still required for production.

## Required production acceptance

- Mount middleware on every protected account route.
- Prove account/environment are resolved server-side and checked against a current grant.
- Test missing, malformed, expired, revoked and wrong-project tokens.
- Test inactive grants, cross-account and DEMO/LIVE scope confusion, grant-store outage and policy-resolver failure.
- Test concurrent grant creation/revocation and audit sequence integrity on PostgreSQL.
- Prove failed audit writes roll back grant changes.
- Verify runtime DB roles cannot mutate or truncate audit history.
- Implement and test one-time first-admin bootstrap.
- Keep live-entry authorization and open-position management authority separate from identity grants.

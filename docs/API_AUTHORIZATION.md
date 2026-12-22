# API authentication and operator-grant administration

**Status:** framework-neutral ASGI middleware and audited grant controller implemented. Production route wiring, database-role provisioning, first-owner bootstrap and Firebase project acceptance remain deployment gates.

## Request authentication flow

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

The middleware is framework-neutral ASGI and adds no mandatory web-framework dependency. The host API must mount it around protected routes and provide a route-policy resolver. That resolver must derive the target account and environment from a validated route/resource lookup. It must never accept account ownership or environment as authoritative merely because the client supplied JSON fields.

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

The first grant administrator cannot be created through the ordinary grant controller because no administrator grant exists yet. Bootstrap must therefore be a deployment-only, one-time procedure:
1. An operator with Google Cloud/Firebase project-owner rights provisions the isolated development project.
2. A trusted deployment operator verifies the first Firebase identity out-of-band.
3. A controlled bootstrap command creates the first account-scoped grant and immutable audit event under a separately controlled, one-time bootstrap authorization.
4. The bootstrap path is disabled permanently after use.
5. No public signup endpoint, client-side claim, or ordinary API route may bootstrap an administrator.

Do not hand-edit a grant row without a corresponding immutable audit record. The bootstrap command and one-time state marker are a remaining implementation/deployment gate; no initial admin is seeded by this PR.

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

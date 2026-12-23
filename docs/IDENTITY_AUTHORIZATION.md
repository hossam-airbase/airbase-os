# Production identity binding — OIDC safety authorization

**Status:** cryptographic verifier implemented; production IdP integration remains configuration/deployment work.

## Trust model

`OIDCJWTAuthorizer` is the safety mutation trust boundary consumed by `AuditedSafetyController`. It verifies JWT signatures using the configured JWKS, pins issuer and audience, restricts algorithms to RS256/ES256, validates expiry/issued-at/not-before, requires subject/token/session identifiers, and authorizes an exact permission plus exact account/environment grant.

Required claims:
- `iss`: exact configured issuer.
- `aud`: configured Airbase API audience.
- `sub`: stable operator subject.
- `exp`, `iat`: token validity.
- `jti`: unique token identifier.
- `sid`: identity-provider session identifier.
- `permissions`: list containing the requested operation permission.
- `airbase_accounts`: list of objects with exact `account_id` and `environment`.

No client-supplied subject, issuer, session, account grant, or permission is trusted. The verified claims are converted into `AuthenticatedOperator` only after token validation, revocation check, permission check and account-scope check.

## Mandatory revocation contract

The injected `RevocationChecker` must check both token ID (`jti`) and session ID (`sid`) against a strongly consistent revocation source. If the source reports revocation or is unavailable, authorization fails closed. Do not implement this as an always-false stub in production.

Recommended provider integration:
1. Use the selected provider's official OIDC discovery document to validate the configured issuer and JWKS URI out-of-band.
2. Configure issuer, audience and JWKS URL through deployment secrets/configuration.
3. Map provider groups/roles into the two explicit claims above using a trusted server-side claim-mapping rule.
4. Implement revocation lookup from provider back-channel logout/session events plus token revocation events, with durable event IDs and replay protection.
5. Enforce API authentication and authorization before constructing the credential passed to `AuditedSafetyController`.
6. Use separate permissions for kill-switch activation and deactivation; do not use a generic administrator boolean.
7. Add provider key-rotation tests, issuer/audience mismatch tests, revoked-session tests, stale-revocation-source tests and account-scope tests.

## Configuration still required

The actual provider cannot be safely guessed. Before deployment, select the IdP and set:
- issuer URL;
- API audience/client identifier;
- JWKS URI;
- permissions claim mapping;
- account-grant claim mapping;
- strongly consistent revocation backend and availability objective;
- API middleware integration and operator RBAC policy.

No production IdP has been configured or connected in this repository yet. Until that work is complete, use only test authorizers in automated tests; do not enable live safety mutation endpoints.

## Failure modes

- Invalid signature, wrong issuer/audience, expired token, missing claims: deny.
- JWKS retrieval/key rotation failure: deny.
- Revocation store unavailable or stale: deny.
- Missing permission or account/environment grant: deny.
- Unknown provider claims: deny; never infer administrator privileges.
- Audit database failure: mutation transaction must fail atomically.

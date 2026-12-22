# Production identity binding — provider-neutral safety authorization

**Status:** provider-neutral OIDC verifier and Firebase Authentication adapter implemented; development Firebase project and Web App provisioned; production project provisioning, grant administration and API middleware remain deployment work.

## Trust model

Airbase separates identity verification from application authorization.

- OIDC providers use OIDCJWTAuthorizer with pinned issuer, audience, JWKS, algorithm allowlist and mandatory revocation checker.
- Firebase Authentication uses FirebaseSafetyAuthorizer and Firebase Admin SDK verification with check_revoked=True.
- Both adapters implement SafetyAuthorizer and return AuthenticatedOperator only after trusted identity verification and server-side permission checks.
- Operator permissions and account/environment grants are resolved from Airbase-owned authorization data, not client request fields.
- The trading domain does not depend on provider SDKs.

## Firebase path

Firebase standard Authentication is the initial low-cost candidate. The Firebase Admin SDK verifies the ID token signature, Firebase project, issuer, audience, expiry and revocation state. Airbase then resolves the exact permission, account ID and environment against identity_operator_grants.

Firebase ID tokens do not provide a standard OIDC session ID. The adapter uses the verified auth_time as a session epoch for audit correlation. Firebase Admin check_revoked=True checks token revocation and disabled-user state. This is not a replacement for Airbase grant revocation: grant changes take effect immediately because each privileged request checks the Airbase database.

Firebase custom claims are not the source of broker-account permissions. Do not put the full account authorization model into ID tokens.

See FIREBASE_AUTHENTICATION.md for setup, pricing boundary, credentials, operational safeguards and acceptance criteria.

## Generic OIDC path

OIDCJWTAuthorizer validates:
- exact configured issuer and audience;
- asymmetric JWT signature through configured JWKS;
- explicit RS256/ES256 algorithm allowlist;
- expiry, issued-at and not-before;
- required subject, token ID and provider session ID;
- mandatory strongly consistent token/session revocation;
- exact permission and account/environment grants.

Provider-specific claims such as sid must be mapped by a trusted adapter; they are not universal OIDC claims. Verify that the provider issues access tokens intended for the Airbase API, not ID tokens intended for a frontend client.

## Server-side grant rules

The operator grant table is Airbase's authorization source. The request-time API role should be read-only. Grant creation/revocation belongs to a separately authenticated administrative workflow with immutable audit. A grant-store outage fails closed.

Do not infer operator permissions from Google sign-in, verified email, Firebase user profile, client-provided roles or a generic administrator flag.

## Production gates

1. Development project is provisioned; provision separate test and production projects before those environments are used.
2. Wire FirebaseSafetyAuthorizer or the chosen OIDC adapter into API middleware.
3. Ensure no endpoint constructs AuthenticatedOperator from request JSON.
4. Implement administrative grant creation/revocation with immutable audit and DB role separation.
5. Test expiry, revocation, disabled accounts, wrong issuer/audience, JWKS rotation and grant-store outage.
6. Configure CSRF/CORS/CSP, secure sessions, rate limiting, account recovery and abuse alerts.
7. Keep live trading disabled until broker, risk and operational gates independently pass.

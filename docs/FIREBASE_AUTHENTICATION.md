# Firebase Authentication — initial identity provider

**Status:** Firebase Admin adapter, ASGI API authentication middleware, audited operator-grant administration, one-time first-admin bootstrap, and the initial Next.js Firebase client are implemented. The development project and Web App are provisioned; real-provider sign-in acceptance and production API/session integration remain open.

## Decision

Use standard Firebase Authentication as the initial managed identity provider. The development project `airbase-os-development` (project number `1002871231726`) and its Web App are provisioned. Keep the project on the Firebase Spark (no-cost) plan with:
- Google sign-in;
- email/password sign-in;
- no phone/SMS authentication;
- no upgrade to Firebase Authentication with Identity Platform;
- no paid Google Cloud resources required by the identity adapter.

The application remains provider-neutral through the SafetyAuthorizer contract. A future Keycloak, Cognito, Auth0, Entra ID or other provider adapter can implement the same contract without changing trading-domain code.

## Critical pricing and feature boundary

Google's published Firebase pricing distinguishes standard Authentication from the optional Identity Platform upgrade. Standard email/social authentication is included in Firebase's no-cost plan subject to product limits. Identity Platform adds features including arbitrary OIDC/SAML federation and has a separate pricing model. Its free allowance for OIDC/SAML is materially smaller than the standard email/social allowance. Do not enable the upgrade or configure a billing account as part of the initial setup.

Google sign-in through Firebase is a native supported provider; it is not the same as allowing arbitrary third-party OIDC providers. When multiple external identity providers are required later, evaluate direct OIDC adapters or a deliberate Identity Platform upgrade after reviewing quotas and cost.

## Trust boundaries

1. Firebase Admin SDK verifies the ID token signature, Firebase project, issuer, audience, expiry and revocation state (check_revoked=True).
2. Airbase resolves permission + account_id + environment against its own identity_operator_grants table.
3. Firebase custom claims are not used as the source of trading permissions or broker-account grants.
4. AuditedSafetyController records the verified principal and session epoch in the append-only safety audit.
5. Risk approval and live-entry authorization remain independent Airbase controls.

A Firebase login alone grants no broker access, no DEMO/LIVE selection, no live-entry authorization and no order-placement permission.

## Configuration

Set AIRBASE_FIREBASE_PROJECT_ID to the exact Firebase project ID. Initialize Firebase Admin with a workload identity / Application Default Credentials where possible. For local development, use a service-account file outside the repository and outside browser assets. Never commit credentials or paste private keys into chat.

Install the optional integration dependency:

```bash
pip install -e ".[firebase]"
```

Use the official Firebase client SDK in the frontend to sign in, then send the resulting short-lived Firebase ID token to the same-origin `/api/*` proxy. Next.js forwards it server-side to `AIRBASE_API_ORIGIN` over HTTPS. The backend verifies it with Firebase Admin. The initial `/api/v1/identity/me` endpoint proves identity only and returns no account grant. Do not trust decoded-but-unverified JWT payloads.

## Server-side grants

identity_operator_grants is Airbase's authorization source. Grants are exact to:
- Firebase issuer;
- Firebase UID (sub);
- permission (for example risk.kill_switch.activate);
- broker account ID;
- environment (DEMO or LIVE).

Grant writes must be exposed only through a separately authenticated administrative workflow, with immutable audit records. The request-time API database role should be read-only for this table. Never grant permissions merely because a user signed in with Google or has a verified email address.

## Operational safeguards

- Firebase Admin verification uses check_revoked=True; verification errors and Firebase outages fail closed for privileged safety mutations.
- Airbase grant-store outage fails closed.
- Use separate Firebase projects for development, test and production.
- Restrict authorized domains and OAuth redirect origins.
- Enable MFA where supported by the selected Firebase configuration and threat model; do not assume MFA is automatically enforced by enabling Google sign-in.
- Protect service credentials with workload identity; rotate any service-account key that is ever created.
- Keep Firebase UID stable as the external subject and map it to an internal Airbase user record.
- Never store Firebase ID tokens in localStorage or IndexedDB. The initial web client explicitly uses Firebase `inMemoryPersistence` and obtains a short-lived ID token only when an API call is made. A page reload requires sign-in again. The authenticated API client sends the token in a Bearer header over TLS with `cache: no-store` and no ambient cookies. A persistent server-managed Firebase session-cookie exchange, including CSRF protection and cookie rotation/revocation, remains a separate backend acceptance item.
- Configure rate limits, login abuse monitoring, account recovery controls and security alerts.
- No live trading authorization is implied by successful authentication.

## Validation still required

- Create separate Firebase dev/test/prod projects.
- Verify real Google and email/password sign-in from the frontend.
- Exercise token expiry, revoked refresh-token/session, disabled user and project/audience mismatch.
- Mount AirbaseAuthenticationMiddleware on every protected account route with an explicit server-side route-policy resolver; this is not yet done.
- Run FirstAdminBootstrap once from a protected deployment command; never expose it as an HTTP endpoint.
- Provision grant administration and DB role separation; verify audit rows cannot be updated, deleted or truncated.
- Validate security rules, CORS, CSRF, session lifecycle and account recovery. The initial memory-only session is intentionally non-persistent.
- Keep live trading disabled until the separate broker, risk and operational gates pass.

## Cost controls

Remain on Spark and do not attach a billing account for the initial identity proof of concept. Phone/SMS is excluded because it can incur per-message charges. Revisit pricing only when a required feature or usage ceiling makes it necessary; never silently upgrade the project.


## Official references

- Firebase pricing and Spark/Blaze plans: https://firebase.google.com/pricing
- Firebase Authentication overview and Identity Platform distinction: https://firebase.google.com/docs/auth/
- Verify Firebase ID tokens on a backend: https://firebase.google.com/docs/auth/admin/verify-id-tokens
- Detect revoked Firebase sessions: https://firebase.google.com/docs/auth/admin/manage-sessions


## API middleware and audited operator grants

See [API_AUTHORIZATION.md](API_AUTHORIZATION.md). The framework-neutral ASGI middleware validates protected API requests using FirebaseSafetyAuthorizer and exact server-side grants. Grant creation/revocation is account- and environment-scoped, permission-checked, and transactionally coupled to immutable hash-chained audit events.

The first owner is established by a one-time deployment-only bootstrap. It requires a verified Firebase ID token and a separately supplied high-entropy bootstrap secret. It cannot be invoked through the public API and grants no trading or LIVE entry authority.

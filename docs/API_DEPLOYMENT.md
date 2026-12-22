# Deploying the Airbase Firebase identity API

**Scope:** minimal identity verification service only. This is not yet the account, broker, risk or order API.

## Runtime

- Python 3.11+
- Install: `pip install -e ".[firebase,api]"`
- Firebase project: `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development`
- Credentials: Application Default Credentials (ADC). Use a developer's ADC login locally and workload identity / attached service identity in hosted environments. Do not commit or distribute service-account JSON keys.
- Start: `airbase-api`

The service validates that the initialized Firebase Admin app matches the configured project. Missing project configuration or credentials fail startup/verification closed.

## Local development

1. Set `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development`.
2. Configure ADC through the approved local Google Cloud authentication flow.
3. Install the `firebase` and `api` extras.
4. Start `airbase-api`; default bind is loopback at port 8000.
5. Set the Next.js server environment variable `AIRBASE_API_ORIGIN=http://127.0.0.1:8000`.
6. Start the web app and authenticate with Google or Email/Password.

The browser calls only same-origin `/api/v1/identity/me`. Next.js forwards the request to the API server. The Firebase ID token is held in Firebase's in-memory persistence and sent in a Bearer header; it is not written to localStorage or IndexedDB. The API response contains only UID subject, issuer, authentication time and an explicit `authorization: not_evaluated` marker.

## Container build\n\nThe minimal API image is defined in `Dockerfile.api`:\n\n```bash\ndocker build -f Dockerfile.api -t airbase-api:dev .\n```\n\nThe image binds to `0.0.0.0:8080`. Supply `AIRBASE_FIREBASE_PROJECT_ID` and a workload identity / attached service identity at runtime. Do not bake credentials into image layers or build arguments.\n\n## Hosted deployment

- Terminate TLS at a trusted ingress/reverse proxy. Never expose the API over public plaintext HTTP.
- Bind the service to the container interface/port required by the hosting platform using `AIRBASE_API_HOST` and `AIRBASE_API_PORT`.
- Configure `AIRBASE_FIREBASE_PROJECT_ID` to the exact environment project.
- Use workload identity or an attached least-privilege service identity for Firebase Admin. Do not store Admin SDK private keys in GitHub source, frontend variables or browser bundles.
- Set Next.js server-side `AIRBASE_API_ORIGIN` to the API's HTTPS origin at build/deployment time.
- Restrict ingress to the frontend proxy where feasible. The identity endpoint itself still requires a valid Firebase ID token.
- Keep development, test and production Firebase projects separate.

## Endpoints and boundaries

| Endpoint | Authentication | Behavior |
|---|---|---|
| `GET /health/live` | None | Liveness only; does not imply Firebase or database readiness |
| `GET /api/v1/identity/me` | Firebase Bearer ID token | Verifies Firebase identity; returns no email, token or permissions |
| `/api/v1/accounts/*` | Airbase grant + route policy required | Returns 503 until the protected account application is explicitly composed |

The identity endpoint is not an account authorization endpoint. A successful response does not create an operator grant, connect a Capital.com account, select DEMO/LIVE, authorize entries, manage positions or permit order submission.

## Current session model

The initial release uses Firebase in-memory browser persistence and short-lived ID tokens. Reloading the page requires sign-in again. No browser cookie session is created. A persistent server-managed session-cookie design is deferred until its CSRF, cookie scope, revocation, rotation and logout semantics have a dedicated ADR and integration tests.

## Acceptance checklist

- [ ] Firebase Admin ADC resolves to the intended project identity.
- [ ] Google sign-in obtains an ID token from the development Web App.
- [ ] Email/Password sign-in obtains an ID token from the development Web App.
- [ ] `GET /api/v1/identity/me` accepts a valid token and returns the expected Firebase UID.
- [ ] Expired, revoked, disabled-user and wrong-project tokens are rejected.
- [ ] Missing/malformed Bearer tokens are rejected.
- [ ] No ID token appears in browser storage, URLs, logs, telemetry or error messages.
- [ ] Next.js same-origin proxy uses HTTPS in hosted environments.
- [ ] API liveness is not represented as account readiness or trading readiness.
- [ ] Account APIs remain unavailable until DB grants and explicit route policies are implemented.

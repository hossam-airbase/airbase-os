# Deploying the Airbase Firebase identity API

**Scope:** minimal identity verification service only. This is not yet the account, broker, risk or order API.

## Runtime

- Python 3.11+
- Install: `pip install -e ".[firebase,api]"`
- Firebase project: `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development`
- Credentials: Application Default Credentials (ADC). Use a developer's ADC login locally and a least-privilege service identity in hosted environments. Do not commit or distribute service-account JSON keys.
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

## Container build

The minimal API image is defined in `Dockerfile.api`:

```bash
docker build -f Dockerfile.api -t airbase-api:dev .
```

The image binds to `0.0.0.0:8080` by default. Supply `AIRBASE_FIREBASE_PROJECT_ID` and a workload identity / attached service identity at runtime. Do not bake credentials into image layers or build arguments.

## Render deployment (native Python web service)

The native Python service uses the existing `airbase-api` entry point. The runtime reads Render's injected `PORT` and binds to `0.0.0.0` when the `RENDER=true` marker is present. This is required for Render's web-service ingress; local development retains its loopback default.

### Render service settings

| Setting | Value |
|---|---|
| Name | `airbase-api-staging` |
| Runtime | Python 3 |
| Branch | `work/firebase-api-integration` |
| Region | Frankfurt (EU Central) |
| Root Directory | Leave blank |
| Build Command | `pip install -e ".[firebase,api]"` |
| Start Command | `airbase-api` |
| Environment | `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development` |

Do not set `PORT` manually; Render supplies it. Do not use the Dockerfile when configuring the native Python runtime.

### Firebase Admin credentials on Render

Firebase Authentication and the Firebase Web App are already provisioned. This section configures only the backend's runtime identity; it does not create another Firebase project or Web App.

The verifier calls Firebase Admin `verify_id_token(..., check_revoked=True)`. Signature verification uses Google's published signing certificates; the revocation/disabled-user check also calls the Firebase Authentication backend. The service identity therefore needs read access to Firebase Authentication user records.

1. In Google Cloud Console, select the existing project `airbase-os-development`.
2. Create a dedicated service account for the staging API, for example `airbase-api-staging`. Do not use a personal Google account or the default broad-privilege compute service account.
3. Grant that service account **Firebase Authentication Viewer** (`roles/firebaseauth.viewer`) on this project. This is a read-only predefined role and includes `firebaseauth.users.get`; do not grant Firebase Authentication Admin, Editor, Owner, or Project Editor.
4. Create a JSON key for this dedicated service account only if no keyless workload identity integration is available for the selected host. Download it directly to a trusted local device. Treat it as a long-lived secret; do not paste it into chat, commit it, email it, or put it in a frontend setting. If organization policy blocks key creation, stop and use an approved keyless identity host rather than weakening that policy.
5. In the Render Dashboard, open the service's **Environment** page. Under **Secret Files**, add a file named `airbase-firebase-admin.json` and paste the JSON file's contents directly into Render's secret-file editor.
6. Add this environment variable to the Render service:

   `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/airbase-firebase-admin.json`

7. Keep `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development`. Never add the JSON contents as a normal environment variable, and never expose either setting to the Next.js browser bundle.
8. Save the secret file and environment variable. Rotate/revoke the service-account key immediately if it is exposed. Restrict who can view or change the Render service's environment and secret files.

Render documents secret files as runtime files at `/etc/secrets/<filename>`. The Python Google authentication library uses `GOOGLE_APPLICATION_CREDENTIALS` to locate the ADC credential file. This is a pragmatic Render-compatible credential bridge, not keyless workload identity; keep the account narrowly scoped and rotate the key on a defined schedule. If the service-account key cannot be created under project policy, do not substitute a broader role or a personal account.

### Deployment order

Render exposes the service's **Environment → Secret Files** editor after the service has been created. The Firebase Admin Python SDK's Application Default Credential is lazily resolved: the API can start and serve its liveness endpoint before the credential file is attached, because the configured Firebase project ID is supplied explicitly. Until the secret file is attached, Firebase token verification cannot complete and must be treated as unavailable; do not accept that state as authentication-ready.

1. Complete the service settings and add the non-secret `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development` variable.
2. Click **Deploy Web Service** to create the Render service. This initial deployment is only a staging bootstrap; do not connect the frontend or treat identity verification as operational yet.
3. After the service appears in the Render Dashboard, open **Environment → Secret Files** and add `airbase-firebase-admin.json` using the procedure above.
4. Add `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/airbase-firebase-admin.json` under Environment Variables.
5. Save the changes and trigger the redeploy if Render does not do so automatically.
6. Inspect startup logs for successful service startup. Never print credential contents or token values.
7. Validate `GET /health/live`, then validate `GET /api/v1/identity/me` with a real ID token obtained from the already-configured Airbase Web App.
8. Test missing, malformed, expired, revoked, disabled-user and wrong-project tokens. A healthy liveness endpoint alone does not prove Firebase authentication works.

## Other hosted environments

- Terminate TLS at a trusted ingress/reverse proxy. Never expose the API over public plaintext HTTP.
- Configure `AIRBASE_FIREBASE_PROJECT_ID` to the exact environment project.
- Prefer workload identity or an attached least-privilege service identity where the host supports it. Do not store Admin SDK private keys in GitHub source, frontend variables or browser bundles.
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

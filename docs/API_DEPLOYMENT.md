# Airbase Trader Pro API deployment — supervised Capital.com DEMO

**Status:** deployable DEMO acceptance slice; not production-ready and not approved for LIVE execution.  
**Runtime:** Python ASGI / Uvicorn, Firebase Admin, Capital.com DEMO REST.  
**Hosting profile:** one API process, one instance, process-local broker session registry.

## 1. What is deployed

The `airbase-api` entry point composes:
- Firebase Admin ID-token verification with revocation checking.
- `GET /health/live` liveness endpoint.
- `GET /api/v1/identity/me` minimal identity verification.
- Firebase-authenticated Capital.com DEMO connection API:
  - `POST /api/v1/broker/capital/DEMO/connect`
  - `GET /api/v1/broker/capital/DEMO/accounts`
  - `PUT /api/v1/broker/capital/DEMO/account`
  - `POST /api/v1/broker/capital/DEMO/disconnect`

Broker credentials are submitted by the signed-in operator over HTTPS and held only in the API process memory. CST and X-SECURITY-TOKEN are never returned to the browser. The account list is broker-sourced; Airbase does not auto-select the broker's initial active account. The operator must select an account, then the API activates it and verifies the active account by reading the broker session back.

This API does not expose order submission. Account activation does not grant OMS/risk authorization. Keep `CAP_ALLOW_TRADING=false`.

## 2. Hosting constraints

Render documents free web services as available without a payment method for its initial free-deploy tutorial. Free services spin down after 15 minutes without inbound traffic, can take about a minute to start again, and have ephemeral local filesystems. These constraints are suitable only for supervised acceptance, not production or unattended trading. See [Render's free deployment guide](https://render.com/docs/free) and [first deployment guide](https://render.com/docs/your-first-deploy).


This release is deliberately constrained:
- Exactly one API worker and one instance. `AIRBASE_API_WORKERS` must be `1`.
- The provider, broker credentials and ephemeral session tokens are process-local.
- A restart, deploy, free-tier sleep or process eviction destroys the session; the operator must authenticate again.
- Idle registry entries expire after 15 minutes; the provider has a more conservative broker-session refresh policy.
- No horizontal scaling, multiple replicas, sticky-session assumptions or durable credential storage.
- Free hosting is for supervised acceptance only. Cold starts and provider availability are not suitable for unattended trade management.

**Production blocker:** replace the process-local registry with a KMS/envelope-encrypted credential vault, distributed session store with generation fencing, per-account distributed locks, audit/revocation and operational alerting. Never store broker passwords or session tokens in plaintext PostgreSQL, browser storage, GitHub secrets as runtime session state, or application logs.

## 3. Render Blueprint

The repository root `render.yaml` defines two free-tier web services:
- `airbase-api-demo` — Python API.
- `airbase-web-demo` — Next.js workspace.

The blueprint sets `CAP_ENV=demo`, `CAP_ALLOW_TRADING=false`, and exactly one API worker. Automatic deployment is disabled so a reviewed operator action is required.

### Create the services

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the `hossam-airbase/airbase-os` GitHub repository and select `main`.
3. Render reads `render.yaml`; inspect both services and their environment values.
4. Create the Blueprint. Do not add a database or worker for this DEMO account-selection acceptance slice.
5. Wait for the API service to finish its first deploy. The liveness route is `https://airbase-api-demo.onrender.com/health/live`.

If the provider changes generated service hostnames, update the web service's server-only `AIRBASE_API_ORIGIN` to the actual API origin and redeploy the web service. It must be HTTPS.

### Firebase Admin runtime identity

The API needs a least-privilege Firebase Admin runtime identity for `verify_id_token(..., check_revoked=True)`.

1. In Google Cloud Console, select the existing project `airbase-os-development`.
2. Create a dedicated service account for this DEMO API.
3. Grant only Firebase Authentication Viewer (`roles/firebaseauth.viewer`) if it provides the required user-read/revocation lookup for this project. Verify the role's current permissions before assignment.
4. Prefer keyless workload identity if the selected host supports it. For this Render blueprint, if no keyless identity integration is available, create a dedicated service-account JSON key and treat it as a high-value secret.
5. In the Render API service, add the JSON as a **Secret File** at `/etc/secrets/airbase-firebase-admin.json`.
6. Confirm `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/airbase-firebase-admin.json` and `AIRBASE_FIREBASE_PROJECT_ID=airbase-os-development`.
7. Restrict Render environment/secret-file access. Never paste the key into chat, GitHub, ordinary environment variables, build logs or a frontend setting. Rotate/revoke immediately if exposed.

If the role cannot support revoked-token checking, stop. Do not grant Editor/Owner or silently disable revocation checking.

### Firebase authorized domain

After Render assigns the web hostname:
1. Open Firebase Console → Authentication → Settings → Authorized domains.
2. Add the exact web hostname, for example `airbase-web-demo.onrender.com`.
3. Confirm Google and Email/Password providers remain enabled.
4. Keep the Firebase Web App client configuration public; never expose the Firebase Admin key.

### Verify the deployment

1. `GET /health/live` returns `200 {"status":"live"}`. This proves liveness only.
2. Sign in to the workspace and verify `GET /api/v1/identity/me` succeeds through the same-origin Next.js proxy.
3. Test invalid, expired, revoked and wrong-project Firebase tokens; each must fail closed.
4. Enter Capital.com DEMO credentials only in the authenticated workspace.
5. Confirm all broker accounts are listed.
6. Explicitly select an ENABLED account and confirm the broker read-back exactly matches the selected ID.
7. Confirm no order route is exposed and `CAP_ALLOW_TRADING=false`.
8. Record only sanitized evidence: commit, deployment IDs, timestamp, account count, masked account identifier and verification result.

## 4. Protected GitHub discovery workflow

After PR integration, the manual workflow is available from the repository default branch:
- GitHub → Actions → **Capital.com DEMO Authentication Acceptance** → Run workflow.
- It uses the protected `capital-demo-acceptance` Environment.
- Required secrets: `CAP_API_KEY`, `CAP_API_PASSWORD`, `CAP_IDENTIFIER`.
- It sets `CAP_ENV=demo` and `CAP_ALLOW_TRADING=false`.
- It authenticates and discovers accounts only. It does not switch the active account or submit orders.

The workflow is a separate protected discovery check; actual operator account selection occurs through the authenticated workspace.

## 5. Operational failure modes

| Failure | Required behavior |
|---|---|
| Firebase Admin credentials absent/invalid | Identity verification unavailable; fail closed. |
| Render cold start/restart | Re-authenticate to Capital.com; never assume the old session survived. |
| Broker session expiry | Provider requires re-authentication and explicit account reactivation. |
| Account switch timeout/reset | Treat result as ambiguous; do not blindly retry PUT. Re-authenticate and read broker session state. |
| Account list changes or selected account becomes disabled | Invalidate Airbase selection and require explicit new selection. |
| More than one API worker/replica | Refuse startup or deployment. |
| Broker API unavailable | Show disconnected/degraded state; never synthesize balances or account state. |

## 6. Explicit exclusions

No live host, LIVE credential path, order submission, position closing, automated strategy execution, real-money account management, durable credential vault, multi-replica deployment, or production SLA is included. Those require separate architecture, security, broker-contract and operational acceptance gates.

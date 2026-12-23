# Firebase development project bootstrap

**Purpose:** record the completed isolated development Firebase project setup and preserve the repeatable procedure for future test/production environments.

## Current development project (completed)\n\n- Firebase project: `Airbase OS Development`\n- Project ID: `airbase-os-development`\n- Project number: `1002871231726`\n- Web App: registered\n- Authentication providers: Google and Email/Password enabled; Phone/SMS disabled\n- Billing: remain on Spark; do not attach a billing account\n- Analytics: not required for the initial authentication integration\n\nThe Web App's public configuration is supplied through `apps/web/.env.local` or deployment environment variables. The API key is public client configuration, not an Admin SDK credential. Do not commit a private key or service-account JSON.\n\n## Provisioning boundary

Project creation requires an authenticated Google account with permission to create Google Cloud projects and accept Firebase terms. This repository change does not create a Google Cloud project, accept terms, or alter the user's Google account. Never place Google credentials or service-account private keys in GitHub or chat.

Future test and production environments must use separate project IDs. Do not reuse `airbase-os-development` for production.

## No-cost setup

1. Open https://console.firebase.google.com/ and select **Add project**.
2. Create the development project. Disable Google Analytics if offered; it is not needed for authentication testing.
3. Do not attach a billing account; keep the project on Spark.
4. In **Authentication → Sign-in method**, enable Google and Email/Password only.
5. Do not enable Phone/SMS, Identity Platform upgrade, arbitrary OIDC/SAML federation, or paid extensions.
6. Restrict **Authentication → Settings → Authorized domains** to the local development host and approved deployment hosts.
7. Under **Project settings → General**, copy the Firebase Project ID (not project display name).
8. Configure backend environment variable `AIRBASE_FIREBASE_PROJECT_ID`.
9. Initialize Firebase Admin with Application Default Credentials / workload identity where supported. For local testing, use a dedicated service-account credential file outside the repository; never commit it.
10. Configure the frontend with the Firebase web app's public configuration. Firebase web config is not a secret, but backend token verification and authorized-domain controls remain mandatory.

## Optional CLI route

With Google Cloud CLI authenticated as the intended project owner, create the project and add Firebase using the official Firebase CLI. Review the target project before every command.

```bash
gcloud auth login
gcloud projects create "$AIRBASE_FIREBASE_PROJECT_ID"
firebase projects:addfirebase "$AIRBASE_FIREBASE_PROJECT_ID"
```

These commands require the relevant CLI tools and IAM permissions. Project creation may be subject to organization policy and project quotas.

## Backend smoke test

After project creation and Admin SDK credential configuration:
- Verify configured project ID exactly matches Firebase.
- Sign in with Google and Email/Password.
- Send the Firebase ID token to a protected Airbase API route over TLS.
- Verify valid token + exact Airbase grant succeeds.
- Verify wrong project, expired/revoked token, disabled user, wrong account/environment, missing grant and grant-store outage fail closed.
- Verify untrusted JSON cannot set identity, roles, permissions, account ownership or environment.
- Verify credentials and tokens never appear in logs.

## Stop conditions

Stop if the console prompts for a billing upgrade, Identity Platform, paid resource, phone/SMS, or any feature outside this minimal scope. Do not accept a paid change silently.

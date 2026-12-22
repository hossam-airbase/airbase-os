# ADR-004: Identity provider strategy and broker-account ownership

- Status: Accepted for initial Firebase Authentication adapter; production rollout pending
- Date: 2026-12-22
- Scope: Airbase user authentication and authorization only
- Related: TDP-004, FirebaseSafetyAuthorizer, OIDCJWTAuthorizer, AuditedSafetyController, Capital.com broker adapter

## Context

Airbase requires authenticated operator identity for account-scoped safety operations. Initial development must avoid recurring subscriptions and unnecessary infrastructure costs while preserving the ability to change providers. User identity must remain independent from broker identity and trading authority.

An identity provider authenticates the human or service identity. It does not authenticate the Capital.com trading account, determine whether that account is DEMO or LIVE, grant trading authority, or replace Airbase's deterministic risk engine.

## Decision

Use standard Firebase Authentication as the initial managed identity provider, on the no-cost Spark plan:
- Google sign-in and email/password only.
- Exclude phone/SMS authentication because SMS can incur charges.
- Do not upgrade to Firebase Authentication with Identity Platform for the initial release.
- Do not attach a billing account or enable paid Google Cloud resources as part of initial identity setup.
- Keep provider integration behind the provider-neutral SafetyAuthorizer contract.
- Store all Airbase operator permissions and broker-account grants in Airbase's own database.

Firebase's standard social/email authentication is the intended initial feature set. Arbitrary third-party OIDC/SAML federation is a separate Identity Platform feature with different quotas/pricing; it is not assumed to be included in the free standard configuration. The published Firebase pricing page currently lists 50,000 MAUs for eligible standard authentication under Identity Platform's pay-as-you-go pricing, but only 50 free MAUs for OIDC/SAML, and Spark limits differ. Pricing and quotas must be rechecked before any upgrade.

## Candidate options

| Provider | Operating model | Cost profile | Principal trade-off |
|---|---|---|---|
| Firebase Authentication (initial choice) | Managed Google service | Standard sign-in on Spark no-cost plan, subject to quotas; SMS excluded; Identity Platform federation not enabled | Low operational burden and no initial subscription; provider-specific account dependency |
| Keycloak | Open-source, self-hosted; or third-party managed hosting | Software license $0; hosting, database, backups, upgrades, monitoring and engineering are additional | Control and portability vs operational ownership |
| Amazon Cognito | Managed AWS service | Usage-based; free allowances depend on tier/provider and can change | AWS-native vs AWS coupling and tier complexity |
| Auth0 | Managed SaaS | Free and paid tiers; plan/feature limits and B2B pricing vary | Fast integration vs subscription/vendor dependency |
| Microsoft Entra ID | Managed Microsoft identity service | Workforce and External ID pricing models differ | Strong fit for Microsoft workforce environments; less aligned with current cost objective |

Pricing is a planning snapshot, not a quote. Verify current plan, region, tax, usage, support and add-on costs before procurement.

## Provider-neutral application contract

The application depends on SafetyAuthorizer and AuthenticatedOperator, never Firebase SDK types or provider-specific claims.

Initial Firebase adapter:
- Firebase Admin SDK verifies the signed ID token, project, expiry and revocation (check_revoked=True).
- Firebase issuer and audience are pinned to the configured project ID.
- Airbase resolves exact operator permission and broker account/environment grants from identity_operator_grants.
- Firebase custom claims are not trusted as the source of trading permissions.
- Firebase auth_time is used as a verified session epoch for audit correlation because Firebase ID tokens do not expose a standard OIDC sid.
- Revocation of an Airbase grant is enforced on each privileged request through the Airbase database.

Future OIDC adapters:
- exact issuer and audience;
- asymmetric signature and configured algorithm allowlist;
- expiry, not-before and issued-at;
- stable subject and token identifier;
- session identifier or provider-specific session mapping;
- strongly consistent token/session revocation;
- server-side account-scoped permission resolution.

Provider-specific adapters may be replaced without changing trading-domain services.

## Account ownership and trading model

Airbase models broker connections independently from identity-provider users:
- A user can connect one or more broker accounts.
- Each connection stores broker, environment, account identifier, credential reference, connection state and ownership/permissions.
- DEMO and LIVE are distinct account records and distinct authorization scopes.
- Environment is verified using broker metadata and API host, never inferred from a display label.
- DEMO and LIVE credentials are stored separately in a server-side secrets vault; never returned to browser clients or placed in localStorage.
- Users can choose their own account preferences and automation policy. Airbase enforces configured limits and mandatory platform safety invariants.
- User responsibility for capital decisions does not remove the platform's obligation to enforce deterministic risk checks, show clear environment/account identity, record authorization, and fail closed on uncertainty.

## Required separation of permissions

1. Identity authentication: who signed in.
2. Broker connection permission: which account the user may connect/read.
3. Live-entry authorization: explicit account-scoped, policy-version-bound, time-limited permission for new entries.
4. Position-management authority: separate authority for permitted actions on existing positions. Expiry of new-entry authorization does not revoke management authority for open positions.
5. Risk approval: independent deterministic decision for each entry/exit action.

## Consequences and safeguards

- Initial sign-in has no subscription cost under the chosen Spark configuration, subject to Google quotas and product terms.
- Airbase does not depend on Google as its trading authorization engine.
- A Firebase outage blocks privileged safety mutations; no unverifiable identity is accepted.
- An Airbase grant-store outage blocks privileged safety mutations.
- Authentication does not imply broker access, live-entry authorization or order placement.
- No identity-provider token or password may be reused as a Capital.com credential.
- Future OIDC federation can be added through a separate adapter or a deliberate paid-tier evaluation; do not silently upgrade.

## Production rollout gates

- Development Firebase project and Web App are provisioned. Create separate test and production projects before using those environments.
- Configure Google and email/password providers; disable SMS.
- Initialize Admin SDK using workload identity/Application Default Credentials where possible.
- Integrate API middleware and server-side grants.
- Separate DB roles for grant administration and request-time reads.
- Test revoked tokens, disabled users, project mismatch, grant revocation and outage fail-closed behavior.
- Configure secure frontend sessions, CSRF/CORS/CSP, rate limits and abuse monitoring.
- Keep live trading disabled until all independent broker and risk gates pass.

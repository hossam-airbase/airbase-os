# ADR-004: Identity provider strategy and broker-account ownership

- Status: Proposed; provider selection pending operator decision
- Date: 2026-12-22
- Scope: Airbase user authentication and authorization only
- Related: TDP-004, `OIDCJWTAuthorizer`, `AuditedSafetyController`, Capital.com broker adapter

## Context

Airbase requires authenticated operator identity for account-scoped safety operations. It must support a self-hosted/open-source deployment and must not couple user identity to a broker account. The selected provider must support OpenID Connect (OIDC), signed JWT access tokens, key rotation/JWKS, MFA or passkeys, session revocation, and integration with server-side authorization.

An identity provider authenticates the human or service identity. It does not authenticate the Capital.com trading account, determine whether that account is DEMO or LIVE, grant trading authority, or replace Airbase's deterministic risk engine.

## Candidate options

| Provider | Operating model | Published pricing snapshot | Principal trade-off |
|---|---|---|---|
| Keycloak | Open-source, self-hosted; or third-party managed hosting | Software license: $0; hosting, database, backups, upgrades, monitoring and engineering are additional. Managed vendors price separately. | Control and portability vs operational ownership |
| Auth0 | Managed SaaS | Current public page shows Free up to 25,000 MAUs; Essentials $35/month up to 500 MAUs; Professional $240/month up to 500 MAUs. B2B pricing differs. | Fast integration and managed operations vs plan/feature and vendor costs |
| Microsoft Entra ID | Managed Microsoft identity service | P1 $7/user/month and P2 $10/user/month, paid yearly; External ID has separate pay-as-you-go pricing. | Strong fit for workforce/Microsoft environments; customer-facing app pricing and product distinction need careful selection |
| Amazon Cognito | Managed AWS service | Lite/Essentials direct sign-in have a 10,000 MAU free tier; Essentials example rate $0.015/MAU above free tier; SMS/email and advanced features may add charges. | AWS-native, usage-based cost vs AWS coupling and tier complexity |

Pricing is a dated planning snapshot, not a quote. Verify current plan, region, tax, usage, support and add-on costs before procurement.

## Account ownership and trading model

Airbase will model broker connections independently from identity-provider users:

- A user can connect one or more broker accounts.
- Each connection stores broker, environment, account identifier, credential reference, connection state and ownership/permissions.
- DEMO and LIVE are distinct account records and distinct authorization scopes.
- Environment is verified using broker metadata and API host, never inferred from a display label.
- DEMO and LIVE credentials are stored separately in a server-side secrets vault; never returned to browser clients or placed in localStorage.
- Users can choose their own account preferences and automation policy. Airbase enforces the user's configured limits and mandatory platform safety invariants.
- User responsibility for capital decisions does not remove the platform's obligation to enforce deterministic risk checks, show clear environment/account identity, record authorization, and fail closed on uncertainty.

## Required separation of permissions

1. Identity authentication: who signed in.
2. Broker connection permission: which account the user may connect/read.
3. Live-entry authorization: explicit account-scoped, policy-version-bound, time-limited permission for new entries.
4. Position-management authority: separate authority for permitted actions on existing positions. Expiry of new-entry authorization does not revoke management authority for open positions.
5. Risk approval: independent deterministic decision for each entry/exit action.

## Proposed provider-neutral implementation

Keep `SafetyAuthorizer` and the OIDC verifier as the application contract. Provider-specific claim mapping and revocation adapters belong in an infrastructure package. Do not let application/domain services depend on Auth0, Entra, Cognito or Keycloak SDK types.

Minimum production claims/validation:
- exact issuer and audience;
- asymmetric signature and configured algorithm allowlist;
- expiry, not-before and issued-at;
- stable subject and token identifier;
- session identifier or equivalent provider session reference;
- account-scoped permissions resolved server-side;
- strongly consistent token/session revocation check;
- short-lived access tokens and refresh-token rotation handled by the provider/client session layer.

Provider tokens must be access tokens intended for the Airbase API, not ID tokens intended for the frontend client. Provider-specific session claims (for example `sid`) must be mapped through a trusted adapter rather than assumed universal OIDC claims.

## Provisional evaluation

- Keycloak is aligned with Airbase's open-source and self-hosting goals, provided Airbase has an operator who owns secure deployment, patching, backup, restore, availability and incident response.
- Cognito is a candidate if Airbase standardizes its production infrastructure on AWS and prefers managed identity operations.
- Auth0 is a candidate when managed developer experience and rapid integration justify subscription/vendor dependency.
- Entra ID is a candidate for workforce/internal deployments already standardized on Microsoft; evaluate External ID separately for a public customer-facing Airbase SaaS.

No provider is selected by this ADR. The owner must choose based on hosting model and operational responsibility before production identity wiring.

## Consequences and safeguards

- Provider-specific integration can be swapped without changing trading-domain services.
- Authentication outage blocks new privileged actions. Existing position-management policy remains separately governed and must not be silently disabled by entry-token expiry.
- Identity-provider outage cannot be treated as proof of revocation status; privileged safety mutations fail closed.
- Emergency position management must have a separately designed, strongly authenticated break-glass process with immutable audit and no new-entry permission.
- No identity-provider token or password may be reused as a Capital.com credential.

## Decision required

Choose one operating preference:
- Self-host / control the infrastructure (Keycloak).
- AWS-managed service (Cognito).
- Managed identity SaaS (Auth0).
- Microsoft workforce identity ecosystem (Entra ID).

The provider selection does not alter the user's ownership of their brokerage accounts or trading decisions.

# 14. Security and Code Isolation

## 14.1 Security objectives

Protect capital, credentials, operator identity, strategy IP, customer/account data, market-data integrity, deployment integrity and audit evidence. Assume internet-facing endpoints, third-party API failure, compromised dependencies, malicious strategy packages and prompt injection attempts.

## 14.2 Identity and authority

- Human users and service workloads have separate identities.
- Use least-privilege roles and resource-scoped capabilities.
- Enforce authorization on the server, not only in the UI.
- Require MFA/step-up verification for secrets, LIVE permission, global kill reset and policy changes.
- Separate environment access, e.g. development, test, DEMO and LIVE.
- Service-to-service identity must be short-lived and workload-bound.
- Revoke sessions/tokens after role change or account/authorization revocation.

## 14.3 Secrets management

Broker API keys, passwords, session tokens, AI keys, database credentials and signing keys live in a managed secret store. Use per-environment paths, narrow workload identity, rotation metadata and access logging. Do not commit `.env`, credentials, private account data or live trade logs. Redact headers, request bodies and exceptions. Secret access itself is audited.

## 14.4 Broker adapter isolation

The broker execution adapter is the only component permitted to access broker order-write credentials. Strategy workers, AI gateway, UI and analytics have no route to the write endpoint or credentials. Enforce this with network egress policy, separate workload identity, secret permissions, firewall rules and API service boundaries, not code convention alone.

## 14.5 Strategy/indicator sandbox

User-authored and imported code executes in an isolated worker:

- unprivileged user, read-only base image and ephemeral workspace;
- CPU, memory, process, file, execution-time and output quotas;
- no host mounts, Docker socket, kernel capabilities or privilege escalation;
- deny outbound network by default; approved data access through a controlled proxy/API;
- no broker, AI, cloud admin, production DB or secret access;
- dependency lock, package allowlist, vulnerability/license scan;
- signed/versioned artifact and reproducible environment;
- killable worker with cleanup and telemetry.

A separate runtime from development editor and trading engine prevents a code edit from changing the strategy currently supervising a live position.

## 14.6 Application security

TLS in transit, encryption at rest, secure cookies, CSRF protection, CSP, XSS defense, CORS allowlist, SQL parameterization, schema validation, upload scanning, SSRF protections, rate limits, secure headers and dependency/container scanning. Admin functions use separate permissions and audit trail.

## 14.7 Supply-chain governance

Pin dependencies with hashes; maintain SBOM; scan vulnerabilities, licenses and provenance; sign build artifacts; protect main branch; use reviewed pull requests, CODEOWNERS and required CI; pin GitHub Actions by immutable SHA where appropriate. No unreviewed package or copied upstream trading code is allowed in the critical path.

## 14.8 Threat model summary

| Threat | Control |
|---|---|
| Credential theft | Secret vault, least privilege, rotation, redaction |
| Strategy malicious code | Sandbox, no secrets/network, resource isolation |
| AI prompt injection | Untrusted data separation, tool allowlist, no execution permission |
| Unauthorized LIVE order | Explicit account-bound authorization, mode gate, risk gate, broker adapter policy |
| Duplicate order | Durable intent, idempotency, UNKNOWN reconciliation |
| Market data manipulation/staleness | Source checks, quote validation, freshness and anomaly detection |
| Operator account confusion | Broker-returned verification and unmistakable LIVE posture |
| Audit alteration | Append-only event journal, hashes, external checkpoints, immutable backup |
| Dependency compromise | Lockfile, SBOM, signature, vulnerability/license checks |
| Frontend/API abuse | Server authorization, CSRF/CORS, rate limits and audit |

## 14.9 Incident response

Prepare playbooks for leaked credentials, suspected unauthorized order, broker mismatch, corrupted audit chain, compromised strategy, AI misuse, database outage and deployment compromise. The first action is to disable new exposure and preserve evidence; position actions follow pre-approved incident policy and broker capabilities. Do not delete logs or attempt ad hoc reconciliation without an auditable case.

## 14.10 Security release gate

LIVE release requires threat model review, penetration testing of auth/authorization and broker-write boundary, secrets scanning, dependency/SBOM review, sandbox escape review, audit integrity test, backup restore test, operator recovery rehearsal and evidence that no non-execution component can invoke broker order writes.

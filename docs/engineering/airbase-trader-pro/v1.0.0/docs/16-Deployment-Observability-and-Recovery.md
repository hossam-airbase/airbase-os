# 16. Deployment, Observability and Recovery

## 16.1 Environment topology

Maintain distinct environments for local development, automated test, staging/DEMO and LIVE. LIVE must use separate database, secrets, service identity, account mapping, network policy and release approval. Do not use production broker credentials in local development or CI.

## 16.2 Initial deployment recommendation

- Web workstation / static frontend deployment.
- Authenticated API backend.
- Trading/OMS/ITME worker with tightly scoped identity.
- Market-data ingestion worker.
- Strategy sandbox workers in an isolated compute boundary.
- PostgreSQL managed database with backups and point-in-time recovery where available.
- Secret manager and KMS-managed encryption.
- Object storage for immutable artifacts, backtests, audit exports and backup copies.
- Monitoring/logging/tracing and alert manager.

Cloud SQL PostgreSQL and Firebase Auth are named in the development baseline; neither provisioning nor production integration is verified by the source files or uploaded bootstrap. Provider-neutral contracts should be retained until actual service setup is confirmed.

## 16.3 Configuration and release

Environment configuration is versioned, validated and separated from secrets. Deploy an immutable image/artifact tied to Git commit SHA, dependency lock, SBOM and configuration version. Use health/readiness checks, gradual rollout where applicable and rollback to a previously approved immutable build. Do not auto-deploy on arbitrary branch pushes to LIVE.

## 16.4 Observability

**Metrics:** feed freshness, stream reconnects, event lag, queue depth, worker heartbeat, API response latency, broker session age, broker API errors/rate-limit responses, order stage latency, UNKNOWN order count/age, reconciliation drift, reserved risk, exposure/margin headroom, ITME evaluation age, strategy failures, kill-switch status and database health.

**Logs:** structured logs with correlation/causation IDs and redaction. Never log secrets or raw tokens. Keep financial event records in the audit ledger, not only text logs.

**Traces:** span across market event, strategy, risk, reservation, OMS, broker adapter, broker response and reconciliation. Use trace sampling carefully; all financial commands still have durable audit records.

**Alerts:** alert on stale market feed, broker disconnect, order UNKNOWN, reconciliation mismatch, unprotected position, risk lockout, daily loss threshold, event lag, DB failover, clock skew and backup/restore failure.

## 16.5 Service-level objectives

Define SLOs only after baseline measurements on selected hosting and broker endpoints. Candidate measurements: p50/p95/p99 latency for data-to-decision and order round trip; data freshness by instrument; uptime; time-to-reconcile; protection confirmation latency; recovery time; recovery point; audit verification. Do not specify unvalidated microsecond HFT targets.

## 16.6 Startup readiness probes

A process can be alive but not READY. Readiness requires database migrations compatible, persistent event processing healthy, broker environment/account verified, session valid, instrument metadata current, market data fresh, reconciliation acceptable, risk policy loaded, no active global kill, and no expired required authorization. Strategy or UI outages need not necessarily block already-open position supervision; define dependency criticality explicitly.

## 16.7 Recovery and disaster recovery

Runbooks must cover process restart, DB failover, corrupted projection rebuild, broker reconnect, credential rotation, market data gap fill, event replay and restore from backup. Recovered services remain in RECOVERING until state is reconciled. Never re-enable new orders merely because a process health check is green.

Backup objectives (RPO/RTO) and retention must be approved and tested. Perform scheduled restore tests to an isolated environment; record evidence and verify Black Box chain integrity after restore.

## 16.8 Offline/resource management

Resource-saving OFFLINE must stop or suspend the explicitly identified workers and subscriptions. If positions exist, default to MANAGE_ONLY unless operator chooses a verified protection handoff or accepts FULL_OFFLINE warning. Display which services stop and what remains active. The backend enforces this state; client-side toggles do not control background workers by themselves.

# Airbase OS — CI Quality and Release Gates

**Status:** Engineering policy; implementation must be introduced incrementally and validated against existing workflows.

## 1. CI objectives

CI is a release control for a real-money execution system. A green unit-test suite alone is insufficient. Every pull request must establish reproducibility, static correctness, database behavior, supply-chain integrity and safety-boundary preservation.

## 2. Required pipeline stages

### Pull-request validation
1. **Repository hygiene:** whitespace, merge-conflict markers, forbidden secret patterns and generated-file policy.
2. **Python quality:** pinned interpreter, dependency installation from lock/constraints, formatter check, linter, static type checks for explicitly typed modules.
3. **Python tests:** unit suite plus PostgreSQL integration suite. Integration tests must not silently skip when PostgreSQL service is unavailable.
4. **Web quality:** lockfile-based deterministic install, TypeScript check, lint and production build.
5. **Database:** apply migrations from a clean PostgreSQL instance; verify migration ordering and constraints; test rollback/failure paths.
6. **Security:** dependency vulnerability review, secret scanning, permission minimization and workflow pinning.
7. **Artifact provenance:** record tested commit SHA, dependency lock digest, migration revision and test counts.

### Protected-branch release checks
- Require all relevant PR checks; prohibit bypass for execution-critical paths.
- Require review for broker adapters, risk, OMS, ledger, settlement, auth, migrations and deployment workflows.
- Require CODEOWNERS coverage for those paths.
- Block direct pushes to protected branches.
- Require linear/controlled history consistent with the stacked PR dependency chain.

## 3. Safety-specific regression suite

Every change touching order execution or accounting must run:
- duplicate and conflicting broker-fill replay;
- cross-account and cross-environment isolation;
- unknown broker outcome and no-blind-retry behavior;
- kill-switch/dispatch race;
- reservation overrun and late-fill exceptions;
- position drift and incomplete-snapshot rejection;
- append-only ledger/journal mutation rejection;
- PostgreSQL concurrency and restart recovery;
- deterministic projection replay.

## 4. Supply-chain and workflow security

- Pin third-party GitHub Actions to full commit SHAs; use least-privilege `permissions`.
- Do not expose secrets to fork-originated pull-request code.
- Use explicit timeouts and bounded concurrency.
- Cache only dependency artifacts, never credentials or mutable execution state.
- Generate SBOM and dependency audit artifacts; define triage SLAs for critical/high findings.
- Use Dependabot/Renovate only with reviewed update PRs and lockfile changes.
- Avoid floating dependency versions and unbounded `pip install` / `npm install` in release pipelines.
- Do not enable automatic deployment or LIVE credential access from CI.

## 5. Rollout sequence

**Stage 0 — inventory:** inspect current workflows, Python packaging, web package manager and lockfiles. Preserve current passing CI as baseline.

**Stage 1 — deterministic installs:** commit valid Python and npm lock/constraint files; migrate install steps without changing runtime dependencies.

**Stage 2 — quality checks:** add formatter/linter/type checks only after resolving existing violations; establish explicit baseline and module coverage.

**Stage 3 — security:** add secret scanning, dependency audit and action SHA pinning; tune policies to avoid false confidence from unreviewed suppressions.

**Stage 4 — database reliability:** enforce migration-from-empty, PostgreSQL integration, concurrency, fault injection and replay checks.

**Stage 5 — release provenance:** publish SBOM, test summary and migration/source digests. Require human approval for deployment.

## 6. Non-goals

- CI must never place real Capital.com credentials in jobs.
- CI must never submit real or DEMO orders as an implicit test.
- A green CI run does not prove broker acceptance, trading profitability, legal compliance or LIVE readiness.
- Do not add expensive or brittle checks without a demonstrated repository-compatible configuration.

## 7. Current known baseline and next inventory

As of the TDP-005 acceptance record, PR #7 exact head `0dce88c165c432542c1718204205b7ae1d22f553` passed both push and pull-request CI with 167 tests, including PostgreSQL integration. Existing workflows have not yet been audited in this change for full-SHA action pinning, lockfile reproducibility, SBOM generation, dependency audit or CODEOWNERS coverage.

The next implementation step is to inspect actual workflow/package files and introduce one quality gate at a time, preserving the known-green test matrix. This document is policy, not a claim that all gates are already implemented.

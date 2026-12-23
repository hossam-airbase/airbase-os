# CI Workflow Audit — 2026-12-23

**Audited branch:** `work/tdp-006-broker-truth-acceptance`  
**Scope:** `.github/workflows/ci.yml`, `.github/workflows/web-ci.yml`, `pyproject.toml`, `apps/web/package.json`, web package directory.

## Confirmed findings

| Control | Before this change | Current state |
|---|---|---|
| Workflow permissions | `contents: read` | Preserved |
| Job timeout | Not configured | 20-minute job timeout added |
| Concurrency cancellation | Not configured | Per-workflow/ref concurrency added |
| Python dependency validation | Not explicit | `pip check` added |
| Python syntax compilation | Not explicit | `compileall src tests` added |
| PostgreSQL service | PostgreSQL 16 service | Preserved |
| Python tests | unittest discovery | Preserved |
| Web type check/build | Present | Preserved |
| Action references | Floating major tags | Still floating; full-SHA pinning pending |
| Python dependency lock | No committed lock/constraints file observed | Pending |
| Web lockfile | No `package-lock.json` observed | Pending; workflow still uses `npm install` |
| Web Node version | Node 24 | Preserved; should be pinned to exact patch or managed by policy |
| Lint/type analysis for Python | Ruff and mypy are optional dev dependencies | Not yet enforced; baseline must be established |
| SBOM/dependency audit | Not observed | Pending |
| CODEOWNERS/protected branch rules | Not verified in this audit | Pending administrator/repository review |

## Changes made in this PR

- Added 20-minute job timeouts to both workflows.
- Added concurrency groups with cancellation of superseded runs.
- Python CI installs the existing `dev` extra, checks dependency consistency with `pip check`, compiles source/tests, and runs the existing unit plus PostgreSQL integration suite.
- Web CI retains the current install path because no package lockfile was present; switching to `npm ci` without a reviewed lockfile would break CI.

## Why action SHA pinning is not yet applied

The existing actions use floating major tags (`actions/checkout@v4`, `actions/setup-python@v5`, `actions/setup-node@v4`). Pinning requires verifying each action's canonical immutable commit SHA and reviewing update automation. Guessing SHAs is not acceptable for a security-sensitive trading platform. This remains an explicit supply-chain hardening task.

## Next safe sequence

1. Generate and review a Python lock/constraints strategy compatible with the project's optional extras.
2. Generate `apps/web/package-lock.json` with the intended Node/npm toolchain, commit it, and switch CI to `npm ci`.
3. Pin GitHub Actions to verified full commit SHAs and establish a controlled update process.
4. Run Ruff/mypy in report-only or baseline mode, remediate existing findings, then enforce.
5. Add dependency audit and SBOM generation with documented vulnerability triage.
6. Verify branch protection, required checks and CODEOWNERS using repository administrator access.


## Verification evidence

The CI workflow changes passed on the exact pre-test-extension commit
`111ac34599626c566956d26ac5e09dc8049fc9b5`:

| Workflow event | Run ID | Result |
|---|---:|---|
| Python CI (push) | 51235793248 | success |
| Python CI (pull request) | 51235800362 | success |
| Web CI (pull request) | 51235800400 | success |

The Python push job completed PostgreSQL service initialization, dependency consistency
validation, source compilation and the full unit/PostgreSQL integration test command.
The Web CI PR workflow completed successfully.

A subsequent commit adds PostgreSQL-specific conflicting-fill and unrelated-integrity-error
regressions. Those tests must pass on that new exact head before the updated branch is
considered green. Prior green evidence is not transferable to a later commit SHA.

## Important limitation

The workflow changes are now committed to the PR branch, but this document does not claim they have passed CI. CI evidence must be associated with the resulting exact head SHA. A green run does not establish broker acceptance or LIVE readiness.

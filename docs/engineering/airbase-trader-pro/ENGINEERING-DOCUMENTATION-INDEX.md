# Airbase Trader Pro — Engineering Documentation Index

The approved, versioned engineering package is maintained in:

- [v1.0.0 README](v1.0.0/README.md) — original approved package entry point and reading order.
- [v1.0.0 Master Engineering Specification](v1.0.0/Airbase-Trader-Pro-Master-Engineering-Specification.md) — consolidated master specification.
- [v1.0.0 Modular engineering documents](v1.0.0/docs/) — 28 domain specifications, contracts, runbooks and architecture views.
- [v1.0.0 Source baselines](v1.0.0/source-baselines/) — brand-normalized archival copies of the approved source documents.
- [v1.0.0 Reference materials](v1.0.0/reference-materials/) — provenance and implementation/research material.

## Current engineering baseline

- [v2.0.0 Engineering Baseline Delta](v2.0.0/ENGINEERING-BASELINE-DELTA.md) — repository-aware architecture baseline, authority boundaries, initial ADR register, data/event contracts, Capital.com verification register, risk/ITME calculations, reference-engine analysis, traceability starter set and dependency-driven roadmap.
- [Repository Implementation Status — 2026-12-24](REPOSITORY-IMPLEMENTATION-STATUS-2026-12-24.md) — exact main SHA, CI evidence, implementation inventory, PR status and current safety gates.

The v1.0.0 package remains immutable and governing. The v2.0.0 document is an additive engineering baseline proposal; it does not silently amend or supersede approved v1.0.0 requirements. Changes to governing requirements must be versioned and reviewed.

The implementation snapshot is time-bounded. Refresh it from the exact GitHub head and current test/deployment evidence. Do not interpret any documentation merge as permission to enable LIVE trading.

## Maintainer rules

1. Keep the approved v1.0.0 package immutable. Subsequent technical changes require a new version or a clearly scoped erratum.
2. Update repository implementation status only with evidence tied to a commit, CI run, deployment and acceptance record.
3. Architecture, broker semantics, risk, authorization, OMS/EMS, ITME and secrets changes require an ADR and corresponding tests/traceability updates.
4. Preserve DEMO-only restrictions until the explicit LIVE release gate has independent evidence and owner approval.
5. Every implementation PR must identify affected requirements, contracts, migrations, tests, runbooks and UI surfaces.

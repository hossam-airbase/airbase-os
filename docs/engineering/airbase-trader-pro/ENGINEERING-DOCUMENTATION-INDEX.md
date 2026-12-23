# Airbase Trader Pro — Engineering Documentation Index

The approved, versioned engineering package is maintained in:

- [v1.0.0 README](v1.0.0/README.md) — package entry point and reading order.
- [Master Engineering Specification](v1.0.0/Airbase-Trader-Pro-Master-Engineering-Specification.md) — consolidated master specification.
- [Modular engineering documents](v1.0.0/docs/) — 28 domain specifications, contracts, runbooks and architecture views.
- [Source baselines](v1.0.0/source-baselines/) — brand-normalized archival copies of the approved source documents.
- [Reference materials](v1.0.0/reference-materials/) — provenance and implementation/research material.

The latest repository implementation snapshot is maintained in [REPOSITORY-IMPLEMENTATION-STATUS.md](REPOSITORY-IMPLEMENTATION-STATUS.md). It must be refreshed from the exact GitHub head and current test/deployment evidence. Do not interpret the engineering specification or this documentation merge as permission to enable LIVE trading.

## Maintainer rules

1. Keep the approved v1.0.0 package immutable. Subsequent technical changes require a new version or a clearly scoped erratum.
2. Update the repository implementation snapshot only with evidence tied to a commit, CI run, deployment and acceptance record.
3. Architecture, broker semantics, risk, authorization, OMS/EMS, ITME, data contracts and secrets changes require an ADR and corresponding tests/traceability updates.
4. Preserve DEMO-only restrictions until the explicit LIVE release gate has independent evidence and owner approval.

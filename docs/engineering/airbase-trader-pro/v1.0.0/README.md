# Airbase Trader Pro — Engineering Documentation

**Version:** 1.0.0  
**Date:** 23 December 2026  
**Document package:** `ATP-ENG-DOCS-1.0.0`

## What this is

This repository-ready Markdown package consolidates the supplied product mandate and engineering documents into a governed technical baseline for **Airbase Trader Pro**: a modular, event-driven automated trading operations platform for intraday CFD trading, initially integrating Capital.com and supporting ChatGPT and Gemini through a controlled AI gateway.

It preserves the approved seven-domain architecture, maps the four operational cockpit hubs and the proposed wings/squadrons, defines trade lifecycle management through ITME, and specifies the controls required before any real-money trading.

## Safety statement

This is engineering documentation, **not a claim of production readiness, broker connectivity, profitability, or live execution capability**. The included bootstrap snapshot is a local prototype only. It explicitly states that it is not production-ready and does not include the Capital.com adapter, live authorization, strategy execution or real-money capability. Do not connect a real-money account based solely on this package or prototype.

## Start here

1. Read [`docs/00-Package-Index-and-Governance.md`](docs/00-Package-Index-and-Governance.md).
2. Review product requirements and governing architecture (`docs/01`, `docs/02`, `docs/03`).
3. Review operating modes/lifecycle and broker integration (`docs/04`, `docs/05`).
4. Review quantitative research, ITME, risk and execution (`docs/06`–`docs/09`).
5. Review data/API/AI/security/UX/operations (`docs/10`–`docs/16`).
6. Use verification gates, roadmap, ADR register, reverse-engineering report, runbook and traceability matrix (`docs/17`–`docs/23`).
7. Review configuration controls, architecture/state diagrams, logical database/event contracts and C4 views (`docs/24`–`docs/27`).

## Package layout

```text
.
├── README.md
├── VERSION
├── CHANGELOG.md
├── SHA256SUMS.txt
├── docs/                    # Consolidated governing engineering specifications
├── source-baselines/        # Branding-normalized copies of supplied source documents
└── reference-materials/     # Prototype inspection and engineering research notes
```

Supplementary specifications 24–27 provide configuration/customization governance, sequence and state diagrams, a logical data/event contract catalogue, and C4 context/container/component views.

## Primary architecture decisions

- Seven technical domains remain the governing architecture.
- Four operational hubs are the cockpit navigation model.
- Six wings / twenty squadrons are a proposed organizational taxonomy, not a set of microservices.
- Five operating modes are distinct from platform lifecycle state and broker DEMO/LIVE environment.
- Deterministic risk is independent of AI; AI cannot invoke broker writes or alter risk/authorization.
- Capital.com is the initial broker adapter; broker capabilities and instrument availability are verified per account/instrument and tagged `VERIFY_AGAINST_BROKER_SPEC`.
- Broker-confirmed state is authoritative; internal orders and positions are reconciled projections.
- Unknown order outcomes are reconciled before retry; no blind resubmission.
- ITME manages the full position lifecycle; full OFFLINE means active supervision stops unless a manage-only handoff remains active.
- No synthetic quote may be labelled or used as live market data. Paper uses genuine live quotes with a virtual ledger; SIM uses historical/replay data.

## Status notation

- `APPROVED BASELINE`: confirmed in the supplied approved specification or explicit user direction.
- `PROPOSED`: engineering recommendation awaiting owner approval.
- `PENDING`: requires a decision or repository inspection.
- `VERIFY_AGAINST_BROKER_SPEC`: provider behavior must be verified before implementation or activation.
- `NOT IMPLEMENTED`: not present in the inspected prototype.
- `RELEASE BLOCKER`: cannot be bypassed for the stated gate.

## Current continuity point

The immediate engineering direction is: verify the exact active GitHub head and CI, integrate the dependency chain in order, deploy the DEMO-only API and workspace, perform protected broker discovery, verify the operator-selected Capital.com account, and only then advance toward DEMO execution capability. Do not infer current PR/CI state without checking the exact commit and run.

## Usage and maintenance

Treat `docs/` as the consolidated baseline. Changes to architecture, money movement, risk, authorization, order lifecycle, broker behavior, persistence or execution require an ADR and corresponding updates to tests and traceability. Keep source-baselines archival and do not edit them as the primary engineering spec. Record implemented status only with PR/commit and test evidence.
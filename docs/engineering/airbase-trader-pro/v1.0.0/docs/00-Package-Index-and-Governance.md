# Airbase Trader Pro — Engineering Documentation Package

**Package:** ATP-ENG-DOCS  
**Version:** 1.0.0  
**Date:** 23 December 2026  
**Status:** Consolidated engineering baseline — owner review required for explicitly marked proposals  
**Product:** Airbase Trader Pro  
**Target:** 2027 initial release; Capital.com CFD integration; ChatGPT and Gemini model integrations

## 1. Purpose and authority

This package consolidates the supplied Master Engineering Mandate, Master Technical Specification, Operating System Blueprint, approved High-Level System Architecture, Full-System Development Plan, and Product Vision Workshop Record. The documents are preserved in `source-baselines/` with branding normalized to **Airbase Trader Pro**. This package is the implementation-oriented reference. Where a conflict exists, this index explains the governing interpretation; unresolved decisions remain explicit and are not treated as approvals.

The governing architecture is the **seven-domain architecture** in document 02. The **four operational hubs** in document 15 are the cockpit/navigation model. The **six wings and twenty squadrons** in document 03 are a proposed organizational taxonomy. These are three different views of one system and must not be translated mechanically into three separate sets of deployed services.

## 2. Safety and scope statement

Airbase Trader Pro is intended to conduct real-money, API-driven intraday CFD trading. It is not yet demonstrated to be production-ready or authorized to trade live capital. The uploaded bootstrap is a local prototype only. No claim in this package constitutes proof of a working Capital.com connection, verified broker account, green remote CI, live authorization, execution correctness, or profitability.

**Primary invariant:** market intelligence, strategies, and AI may propose; deterministic risk and authorization controls decide whether an action is permitted; the OMS/EMS and broker adapter perform only authorized actions; broker-confirmed state is authoritative for real orders and positions.

No system or strategy can guarantee returns. Capital preservation, operational integrity, and net-of-cost validation take precedence over trade frequency.

## 3. Reading order

| Order | Document | Primary use |
|---:|---|---|
| 1 | `01-Product-Vision-and-System-Requirements.md` | Product mission, scope, requirements and success criteria |
| 2 | `02-System-Architecture-Design.md` | Governing architecture, domains, planes and deployment principles |
| 3 | `03-Domain-and-Component-Specification.md` | Component ownership, boundaries and organizational mapping |
| 4 | `04-Operating-Modes-and-Lifecycle.md` | Operating modes, platform lifecycle, strategy and account-state separation |
| 5 | `05-Capital-com-Broker-Integration.md` | Broker abstraction, Capital.com connectivity and conformance |
| 6–10 | Quant, ITME, risk, execution, market data | Trading and safety critical-path design |
| 11–14 | Events/data, API, AI, security | Platform contracts and trust boundaries |
| 15–18 | UX, operations, verification, roadmap | Operator workflow and delivery controls |
| 19 | `19-ADR-Register.md` | Decisions, pending approvals and change-control template |
| 20 | `20-Reverse-Engineering-and-Reference-Review.md` | Field-tested engine patterns and licensing cautions |
| 21 | `21-Operator-Runbook.md` | Setup, startup, active trading, incidents and shutdown |
| 22 | `22-Risk-and-Failure-Mode-Register.md` | Failure scenarios, detection, containment and evidence |
| 23 | `23-Requirements-Traceability-Matrix.md` | Source requirement to document/test traceability |
| 24 | `24-Configuration-Management-and-Customization.md` | Profiles, settings, versioning and restore operations |
| 25 | `25-Architecture-Diagrams-and-State-Machines.md` | Runtime flows, state machines and deployment diagram |
| 26 | `26-Database-Schema-and-Event-Contracts.md` | Logical schema, constraints and event catalogue |
| 27 | `27-C4-Architecture-Views.md` | C4 context, container and component diagrams |

## 4. Source baseline inventory

1. `01-Master-Engineering-Mandate.md` — primary product mission, seven approved domains, ITME, Capital.com, AI, Black Box, notifications, security, performance, acceptance, operator procedures.
2. `02-Master-Technical-Specification.md` — indicator/strategy libraries, quantitative studio, customization, lifecycle and explicit live authorization.
3. `03-Operating-System-Blueprint.md` — engine decomposition, risk/AI separation, broker and execution architecture, research and stack.
4. `04-High-Level-System-Architecture.md` — approved seven domains, command/intelligence/execution planes, event model, risk authority and service boundaries.
5. `05-Full-System-Development-Plan.md` — four hubs, five modes, strategy governance, atomic reservations, Black Box and current release sequence.
6. `06-Product-Vision-Workshop-Record.md` — six proposed wings, twenty proposed squadrons, eight technical layers, data platform, workstation and roadmap.

The original uploaded files are the provenance sources. Source copies in this package are branding-normalized archival copies, not proof of implementation.

## 5. Reconciliation rules

- **Seven domains govern engineering decomposition.** The original High-Level System Architecture was explicitly approved as the foundational architecture.
- **Four hubs govern UX navigation:** Airbase Command, Airbase Intelligence, Airbase Fleet, Airbase Defense.
- **Six wings / twenty squadrons are organizational labels.** The source expressly calls the twenty-squadron list a proposal, not a formally approved production organization.
- **Five operational modes govern the trading control posture:** SURVEILLANCE, SIMULATION, PAPER_OPERATIONS, ASSISTED, AUTONOMOUS. The earlier three-mode manual/assisted/autonomous description is represented as interaction policy within the five-mode model; manual is not a sixth execution mode.
- **Platform lifecycle is a different state machine** from trading mode and broker account environment.
- **DEMO/LIVE is an account environment**, not a platform operating mode. A LIVE account connection does not imply permission to send live orders.
- **Initial AI integrations are ChatGPT and Gemini.** Both remain advisory-only unless a future ADR and explicit owner approval define a narrower, safe tool capability.
- **Modular monolith first.** Domain boundaries and typed events are mandatory; independent microservices are introduced only where scaling, isolation, availability, or team ownership justify them.
- **No invented broker capabilities.** Every Capital.com endpoint, payload, limit, instrument, order type, stop rule, hedge behavior, and account constraint is `VERIFY_AGAINST_BROKER_SPEC` until validated against the live official specification and the selected account.

## 6. Terminology

| Term | Meaning |
|---|---|
| Airbase Trader Pro | Product / platform name |
| Mission | Governed trading operation with strategy, thesis, limits, lifecycle and attribution |
| Squadron | Organizational grouping of related strategy agents; not necessarily a process |
| Strategy | Versioned deterministic or hybrid decision implementation |
| Agent | Bounded orchestration/analysis worker with explicit permissions |
| Trade intent | Non-executable proposal submitted by a strategy |
| Trade plan | Canonical, validated, risk-assessed proposed transaction |
| Reservation | Atomic temporary reservation of portfolio/platform capacity for one plan hash |
| ITME | Intelligent Trade Management Engine; active lifecycle manager for positions |
| OMS | Order Management System; durable order intent and lifecycle state |
| EMS | Execution Management System; broker interaction and execution control |
| Black Box | Append-only, tamper-evident lifecycle record and reconstruction interface |
| Broker truth | Broker-confirmed account, order, deal and position state |

## 7. Status vocabulary

- **APPROVED BASELINE:** directly specified as approved in source material or explicit owner instruction.
- **PROPOSED:** engineering recommendation pending owner approval.
- **VERIFY_AGAINST_BROKER_SPEC:** broker behavior or current contract must be checked before implementation/activation.
- **NOT IMPLEMENTED:** no verified code or operational evidence in the inspected prototype.
- **RELEASE BLOCKER:** must pass before the stated release gate.

## 8. Change control

Every change that affects architecture, capital risk, order semantics, account/environment routing, live authorization, strategy isolation, persistent event contracts, or broker conformance requires an ADR. Risk, authorization, OMS, EMS, broker, lifecycle and persistence changes require code-owner review, deterministic tests, fault-injection tests where applicable, and CI evidence on the exact commit to be released.

## 9. Package contents

Documents 24–27 add configuration/customization contracts, architecture/state diagrams, the logical database/event catalogue and C4 views. The `docs/` directory contains the consolidated specifications. `source-baselines/` contains the source documents under the new brand. `reference-materials/` contains a factual review of the uploaded bootstrap archive and external engineering references. The root README explains the package and safety boundary.
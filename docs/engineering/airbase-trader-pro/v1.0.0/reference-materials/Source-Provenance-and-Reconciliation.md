# Source Provenance and Reconciliation Notes

| Source baseline | Main content carried forward |
|---|---|
| 01 Master Engineering Mandate | Mission; approved seven domains; ITME; Capital.com; command center; charting; Black Box; alerts; ChatGPT/Gemini; engineering, security, performance, roadmap, testing and runbook |
| 02 Master Technical Specification | Indicator/strategy libraries; Python studio and sandbox; configuration and reset behavior; platform lifecycle; start/offline semantics; explicit LIVE authorization |
| 03 Operating System Blueprint | Engine decomposition; deterministic/AI separation; market regimes; broker adapter, order lifecycle, risk, research, UI, storage and stack |
| 04 High-Level System Architecture | Seven domain authority; control/intelligence/execution planes; typed events; risk/OMS/reconciliation boundaries |
| 05 Full-System Development Plan | Four hubs; five modes; 16-state governance requirement; atomic reservations; Cloud SQL/PostgreSQL target; Black Box; DEMO/LIVE separation |
| 06 Product Vision Workshop Record | Six wings/twenty proposed squadrons; eight-layer view; data platform; instrument master; workstation and roadmap |

## Reconciled ambiguities

1. **Architecture views:** seven domains are technical authority; four hubs are UX; six wings/twenty squadrons are an organizational proposal.
2. **Modes:** five-mode development plan is the more detailed operating-mode baseline. Manual operation is modeled as user interaction within allowed modes.
3. **Lifecycle:** platform lifecycle, strategy lifecycle and broker account environment are separate state dimensions.
4. **16 strategy states:** requirement is present, full canonical labels are not fully defined in sources; the list in document 04 is a proposal requiring owner sign-off.
5. **Frontend framework:** Next.js appears in the Master Technical Specification while the Product Vision proposes Vite/React; decide based on existing repository and ADR-016.
6. **Authentication/hosting:** Firebase Auth and Cloud SQL PostgreSQL are targets in the development plan but actual provisioning is not established by reviewed documents.
7. **AI:** development plan illustrates Gemini briefings, but the master mandate explicitly requires ChatGPT and Gemini as initial provider support; both are included in the target design.
8. **Current implementation:** the bootstrap archive does not represent the full architecture and is expressly not production-ready.

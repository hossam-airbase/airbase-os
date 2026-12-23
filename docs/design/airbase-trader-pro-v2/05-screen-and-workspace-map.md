# 05 — Screen and Workspace Map

The original 15 functional destinations are retained as capabilities, grouped into cohesive workspaces rather than exposed as a flat page list.

| Workspace | Screen IDs | Included capabilities |
|---|---|---|
| Command Desk | UI-01 | Command Center, system overview, operational status |
| Market Desk | UI-02, UI-06 | Market Workstation, opportunity discovery |
| Intelligence & Research | UI-03, UI-04 | Intelligence Center, Quantitative Research |
| Strategy Studio | UI-05, UI-08 | Strategy Center, Squadron Command |
| Execution Desk | UI-07, UI-09, UI-10 | Mission Control, Trading Operations, Position Management |
| Risk & Portfolio | UI-11, UI-12, UI-14 | Risk Defense, Portfolio Center, Performance Center |
| Broker & Platform Control | UI-13, UI-15 | Broker Control, System Administration |

## Workspace contract
Each workspace defines: entry route, primary task, default panel composition, allowed panel set, role/permission requirements, data dependencies, empty/loading/stale/degraded states, command catalogue, keyboard map, responsive transformation and acceptance tests.

## Shared contextual surfaces
Instrument inspector, order ticket, proposal review, position inspector, risk detail, notification centre, account selector, connection diagnostics, command palette, emergency-stop dialog and audit/event detail are shared surfaces. They retain context and return the operator to the originating workspace.

## Per-screen completion gate
A screen is not design-complete until desktop/tablet/mobile states, menus, overlays, context actions, keyboard interactions, loading/empty/error/stale states, data provenance, permission states and accessibility behavior are specified and reviewed. The workstation prototype is a concept, not proof that all 15 destinations are implemented.

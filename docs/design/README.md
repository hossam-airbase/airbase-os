
# Airbase Trader Pro Design System

This directory contains the canonical product design contract and design-to-code handoff.

- DESIGN.md — complete product design system, accessibility, responsive layout and screen UX contract.
- FIGMA_LIBRARY_SPEC.md — shared Figma library structure, variables, component variants and prototype requirements.
- React token source: apps/web/src/app/design-tokens.css.
- Initial trading UI slice: apps/web/src/components/trading/.

## Figma status

The Figma connection is present, but no design-file creation or editing action is exposed by the connected tool set in this execution environment. The library blueprint is committed and ready to apply in the Airbase Figma team. No Figma file or library publication is claimed until a real file URL and published version can be verified.

## Governance

Design tokens and component contracts are source-controlled. Update DESIGN.md first, then CSS variables, React components, and the Figma library in the same pull request. Do not merge a Figma-only change that does not preserve the implementation contract.

# 02 — Visual System

## Direction
A restrained professional trading-terminal aesthetic: high information density without visual noise, clear hierarchy, precise typography, deliberate spacing, low-chroma surfaces and semantic color reserved for market/risk meaning. Avoid oversized dashboard cards, decorative gradients, excessive glass effects and gratuitous animation.

## Surface hierarchy
1. Application shell — persistent, compact.
2. Workspace canvas — dominant and task-specific.
3. Docked panels — supporting market/account context.
4. Floating surfaces — menus, popovers, inspectors and dialogs.
5. Critical overlays — authorization, emergency stop and destructive confirmation.

Depth and elevation communicate interaction hierarchy, not decoration. Floating surfaces need clear boundaries, shadows and deterministic dismissal behavior.

## Color semantics
Use semantic tokens rather than hard-coded colors: background/surface/elevated surface/border/divider; primary/secondary/muted/inverse text; accent/selected/focus; positive/negative/neutral market movement; info/warning/critical/success risk states; DEMO/LIVE environment distinction. Color is never the sole carrier of meaning; pair with labels, icons and accessible contrast.

## Typography and density
Use tabular numerals for prices, quantities, P&L and timestamps. Align numeric columns by decimal position where practical. Provide Focused and Command density modes; preserve legibility and hit targets in both. Distinguish instrument, price, change, unit, currency and timestamp.

## Responsive behavior
Desktop: multi-panel workstation with resizable docks and multi-chart layouts. Tablet: collapsible rails and adaptive panel host. Mobile: prioritized single-task views, bottom navigation or compact rail, full-screen inspectors and order review; do not merely shrink desktop columns.

## Accessibility and motion
Target WCAG 2.2 AA. Full keyboard access, visible focus, logical focus order, screen-reader labels, reduced-motion support and non-color status cues are required. Motion should explain panel transitions and state changes; respect reduced-motion settings. No animation may delay critical safety feedback.

## Component families
Application shell; workspace selector; navigation flyout; command palette; chart toolbar; drawing rail; chart surface; watchlist; symbol details; depth ladder; news/alert feed; risk inspector; bottom trading terminal; order ticket; proposal review; status/provenance badge; notification centre; confirmation dialog; emergency stop control. Each family requires documented states, variants, empty/loading/error/stale states and keyboard behavior.

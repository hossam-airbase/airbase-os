
# Airbase Trader Pro — Figma Library Blueprint

**Status:** design-to-code handoff. Source of truth: DESIGN.md and the React implementation under apps/web/src/components/trading/.

## 1. Figma file and page architecture

Create a Figma Design file named **Airbase Trader Pro — Product & Component Library** with these pages:

| Page | Purpose | Required sections |
|---|---|---|
| 00 · Foundations | Variables and design foundations | Brand mark, color modes, type specimens, spacing grid, glass guardrails |
| 01 · Core Components | Reusable auto-layout components | Inputs, buttons, badges, navigation, table rows, ticket, confirmation card |
| 02 · Trading Workspace | Desktop compositions | Focused / Command; watchlist, chart, depth, ticket, blotter |
| 03 · Responsive | Adaptive layouts | Desktop, laptop, tablet, compact mobile, foldable |
| 04 · Interaction Flows | State-machine prototypes | Draft, validation, confirmation, blocked, cancel, unknown broker response |
| 05 · Editorial Assets | Visual identity assets | Aperture mark, icon family, technical linework, empty-state illustrations |
| 06 · QA & Redlines | Engineering handoff | Spacing, keyboard order, semantic names, WCAG evidence |

## 2. Figma variable collections

### ATP / Semantic Color

Create modes: Dark, Light, High Contrast Dark, High Contrast Light. Variable names must match the CSS semantic names:

- color/canvas, color/surface, color/surface-elevated, color/surface-sunken
- color/border, color/divider
- color/text-primary, color/text-secondary, color/text-muted
- color/brand, color/action-primary-bg, color/action-primary-fg
- color/bid, color/ask, color/profit, color/loss
- color/warning, color/danger, color/neutral, color/focus-ring

Exact palette values live in DESIGN.md and are mirrored in apps/web/src/app/design-tokens.css. Do not create one-off semantic aliases.

### ATP / Space & Shape

- Spacing: 4, 8, 12, 16, 20, 24, 32, 40 px.
- Radius: 2, 4, 6, 8 px; pill radius only for status-dot containers.
- Elevation: levels 1, 2, 3, matched to CSS tokens.

### ATP / Glass Preference

Expose four user settings in both Dark and Light themes:
- Ultraclear: 72% overlay fill / 20 px blur.
- Default: 84% / 16 px.
- Fully tinted: 94% / 8 px.
- High contrast / reduce transparency: 100% / 0 px.

Glass is permitted only on floating chrome. Data canvases, charts, books, tables, and blotters remain opaque in every variant.

### ATP / Density

Variants: Focused and Command. Both map to the same component set. Variants change spacing, panel height and metadata visibility only; actions, tab order, and meaning remain identical.

## 3. Component set and variant contract

| Component | Required properties |
|---|---|
| Button | Variant=Primary/Secondary/Tertiary/Danger; Size=Compact/Default; State=Default/Hover/Pressed/Focus/Loading/Disabled |
| Field | Type=Text/Number/Select; State=Default/Focus/Error/Disabled; Density=Focused/Command |
| StatusBadge | Tone=Neutral/Success/Warning/Danger/Info; Size=Compact/Default |
| DataTable | Density=Focused/Command; State=Loaded/Empty/Loading/Error/Stale |
| WatchlistRow | State=Default/Selected/Unavailable; Density=Focused/Command |
| OrderBookRow | Side=Bid/Ask; State=Default/Imbalanced/Unavailable; Density=Focused/Command |
| OrderEntryTicket | Side=Buy/Sell; OrderType=Market/Limit/Stop; State=Editing/Invalid/Review/Disabled |
| AIConfirmationCard | State=Review/Validating/Blocked/Ready/Submitting/Accepted/Partial/Rejected/Unknown |
| WorkspaceToolbar | Density=Focused/Command; Glass=Ultraclear/Default/FullyTinted/HighContrast |
| ChartPanel | State=Live/Stale/Unavailable/Loading/Error; Density=Focused/Command |

All components need visible keyboard-focus variants. Status and trade side are never encoded by color alone.

## 4. Trading workspace frames

### Desktop 1440 × 1000

Three columns: watchlist, central market column, order entry. Central market combines chart and depth. Positions/orders blotter spans full width. Header/control rail may use glass; every data panel is opaque.

### Laptop 1024–1150 px

Use a split pane: central market view and order ticket remain side-by-side; watchlist moves below the market pane and the blotter spans the full workspace. Keep account/environment context visible.

### Desktop-width laptop / 1280 × 800

Retain the three-column arrangement when the actual content container can satisfy the watchlist, market and ticket minimums. Re-compose at the container breakpoint rather than relying only on viewport width.

### Tablet / foldable

At a usable content width around 720 px or more, preserve a split market/ticket pane where each side remains readable; move the watchlist below the market panel. At narrower widths, stack the panels. Preserve ticket draft, selected instrument, timeframe, and filters when moving between compositions.

### Mobile 390 × 844

Use compact monitoring. Keep P&L and critical alerts at the top when real data is available. Ticket uses one column. Confirmation opens as a full-width review sheet with explicit cancel and disabled/authorized primary state.

## 5. Confirmation prototype flow

Model a state machine, not a click-through animation that implies broker execution:

Editing → DraftReview → RiskValidation → ConfirmationReady or Blocked → TraderAuthorization → Submitting → Accepted / Partial / Rejected / Unknown.

For the current implementation slice, the only valid reachable state is Blocked because quote freshness, broker account context, margin, server-side risk authorization and order submission are not connected.

The confirmation card must show immutable parameters under review: instrument, side, type, quantity, price rule, time-in-force, stop, target, account, environment, quote time, fees, margin impact and worst-case loss. Parameter change invalidates the card. Unknown broker response never triggers automatic retry.

## 6. Engineering handoff

- Token source: apps/web/src/app/design-tokens.css.
- React components: apps/web/src/components/trading/.
- Workspace composition: TradingWorkspace.tsx.
- Responsive styles: apps/web/src/app/trading-workspace.css.
- Product UX and accessibility source: DESIGN.md.
- Every theme and density needs keyboard, contrast, target-size, stale/error/empty-state QA.
- Figma annotations record keyboard order, target sizes, focus appearance and screen-reader naming.

## 7. Publication checklist

- [ ] Create the shared file in the Airbase team/project.
- [ ] Import the variable collections and apply all four color modes.
- [ ] Publish Foundations as a team library.
- [ ] Publish core components with named variants and descriptions.
- [ ] Build desktop, laptop, compact mobile and foldable frames.
- [ ] Prototype draft → blocked confirmation and annotate future authorized path separately.
- [ ] Attach contrast evidence and accessibility review.
- [ ] Add the Figma file URL and library version to docs/design/README.md.

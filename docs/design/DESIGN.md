---
title: Airbase Trader Pro — Product Design System
product: airbase-trader-pro
version: 1.0.0
status: foundation-specification
last_updated: 2026-12-23
owners:
  - Product Design
  - Design Systems
  - Trading UX
platforms: [desktop-web, tablet-web, mobile-web, foldable]
accessibility_target: WCAG-2.2-AA
principles:
  - calm-authority
  - user-controlled-translucency
  - density-as-a-dial
  - explicit-trader-authorization
  - adaptive-multi-shape-layout
  - accessible-by-default
---

# Airbase Trader Pro — Design System & Product UX Specification

> **Design thesis:** Airbase Trader Pro is a professional trading instrument, not a trading-themed consumer app. Its visual language is built around calm authority, precise financial typography, configurable information density, explicit risk communication, and interfaces that make system state and trader intent unmistakable.

This document is the design contract for product designers, frontend engineers, design tooling, and AI coding agents. Components must consume semantic tokens, preserve state across responsive layouts, and expose the interaction and accessibility requirements defined here. Local, undocumented colors or one-off interaction patterns are not permitted in production surfaces.

## 0. Product principles and safety boundaries

### 0.1 Design principles

1. **Clarity before atmosphere.** Visual craft supports reading and action; it never competes with prices, exposure, risk, or order state.
2. **Opaque data surfaces.** Charts, order books, tables, balances, and risk panels always sit on fully opaque surfaces. Glass is reserved for floating navigation, toolbars, menus, and transient overlays.
3. **One system, adjustable density.** Focused and Command modes are two presentations of the same components and information model. Density must not change semantics, keyboard order, or available actions.
4. **Trader remains the decision-maker.** AI can explain, calculate, compare, and propose. It cannot silently submit an order, alter protective orders, or liquidate a position. Every irreversible action requires a visible confirmation card and explicit trader authorization.
5. **State is never implied.** Display connection, quote freshness, account environment, order lifecycle, and risk limits as explicit states with text labels and timestamps.
6. **Responsive means re-composition.** Preserve the selected instrument, timeframe, ticket draft, filters, and scroll context when moving between compact, split-pane, and multi-panel layouts.
7. **Accessible by construction.** Contrast, focus, target size, semantic structure, keyboard interaction, and screen-reader announcements are component requirements, not end-stage polish.

### 0.2 Non-negotiable trading UX safeguards

- The active account context is persistently visible: account label, masked identifier, account type, and environment (`DEMO` or `LIVE`). Do not rely on color alone to distinguish environments. Use text, a shape/icon, and a strong placement convention.
- `LIVE` is explicit in the header and repeated on the final confirmation card. Do not use a color-only toggle between Demo and Live. Account changes require a deliberate action and visible confirmation of the newly selected account.
- A confirmation card must show the exact instrument, side, order type, quantity, order price or price rule, time-in-force, stop-loss, take-profit, estimated fees where available, margin impact, worst-case loss estimate where calculable, account, environment, and quote timestamp.
- Recompute risk and validate quote freshness immediately before final submission. If any material parameter changes, invalidate the previous confirmation and render a new card.
- A confirmation is not a guarantee of execution. Distinguish `Ready to submit`, `Submitting`, `Accepted`, `Partially filled`, `Rejected`, `Cancelled`, and `Unknown — verify with broker`.
- Never automatically retry an order when the submission result is uncertain. Show the correlation/reference ID, retain the draft, and direct the trader to reconcile broker state first.
- For stop modification, liquidation, cancel/replace, and bulk actions, display the current value and proposed value side by side. State exactly which positions/orders are affected.
- If quotes, account state, margin, or risk calculations are stale/unavailable, disable the relevant irreversible action and explain why. Do not substitute stale values without a prominent stale indicator.
- No trade action may be triggered by hover, drag release, keyboard focus, AI text generation, or a chart gesture alone. A chart gesture may stage a draft, but must not submit it.

## 1. Visual identity

### 1.1 Brand character

**Keywords:** measured, exact, resilient, editorial, quietly technical, human-crafted.

The product should feel closer to a premium instrument panel or a well-made financial terminal than a crypto exchange. Use a controlled palette, disciplined geometry, strong typographic hierarchy, and modest tactile detail. Avoid neon gradients, glowing purple AI motifs, excessive rounded cards, decorative candlesticks, glass panels under data, and gamified P&L treatments.

### 1.2 Brand mark direction

Create a proprietary geometric mark from two parallel vertical rails and a precise diagonal bridge, suggesting a calibrated channel, runway, or instrument aperture. The negative space should form a restrained abstract `A` without relying on a literal aircraft or coin symbol.

- Primary lockup: symbol + lowercase `airbase`; `TRADER PRO` is a compact uppercase descriptor, not part of the symbol.
- Small mark: the two-rail aperture only; must remain distinguishable at 16 × 16 px.
- Clear space: at least one symbol-stroke width around the mark.
- Do not put the mark inside a coin, shield, or glowing gradient.
- Minimum stroke: 1.5 px at 24 px viewBox; use optical adjustments for 14–16 px sizes.

## 2. Color architecture

### 2.1 Semantic token rules

Use semantic names in components; palette names are implementation values. `bid` and `ask` are market-side semantics, while `profit` and `loss` are outcome semantics. They may share values in a theme but must remain separate tokens so the product can evolve without changing component intent. Always pair color with labels, signs, icons, arrows, or patterns.

#### Dark theme — obsidian/slate

| Token | Hex | Intended use |
|---|---:|---|
| `color.canvas` | `#101820` | App background, outer workspace |
| `color.surface` | `#17232D` | Main panels, tables, chart canvases |
| `color.surface-elevated` | `#202F3B` | Nested cards and raised opaque panels |
| `color.surface-sunken` | `#0C141B` | Inputs and recessed control wells |
| `color.border` | `#667985` | Control boundaries and important panel edges |
| `color.divider` | `#3B4A55` | Non-semantic row separators |
| `color.text-primary` | `#F1F4F5` | Main text and key values |
| `color.text-secondary` | `#B9C5CC` | Supporting text |
| `color.text-muted` | `#AAB7BF` | Metadata; do not use for critical values |
| `color.brand` | `#B8D3C9` | Brand accent, focus-adjacent highlights |
| `color.action-primary-bg` | `#B8D3C9` | Primary action fill |
| `color.action-primary-fg` | `#10231D` | Text/icon on primary action |
| `color.bid` | `#48B9A0` | Bid-side labels and depth |
| `color.ask` | `#E18C82` | Ask-side labels and depth |
| `color.profit` | `#48B9A0` | Positive P&L / gain |
| `color.loss` | `#E18C82` | Negative P&L / drawdown |
| `color.warning` | `#E8BA65` | Caution / approaching threshold |
| `color.danger` | `#F08D83` | Critical risk / destructive action |
| `color.neutral` | `#B9C5CC` | Neutral state |
| `color.focus-ring` | `#D7E8E1` | Keyboard focus outline |

#### Light theme — warm alabaster/stone

| Token | Hex | Intended use |
|---|---:|---|
| `color.canvas` | `#F3F0E9` | App background |
| `color.surface` | `#FBFAF6` | Main panels and tables |
| `color.surface-elevated` | `#FFFFFF` | Nested cards and floating opaque sheets |
| `color.surface-sunken` | `#E8E4DA` | Inputs and recessed control wells |
| `color.border` | `#77766F` | Control boundaries and important panel edges |
| `color.divider` | `#D7D2C8` | Non-semantic row separators |
| `color.text-primary` | `#1E2930` | Main text and key values |
| `color.text-secondary` | `#46545B` | Supporting text |
| `color.text-muted` | `#566269` | Metadata; do not use for critical values |
| `color.brand` | `#1F6658` | Brand / primary action |
| `color.action-primary-bg` | `#1F6658` | Primary action fill |
| `color.action-primary-fg` | `#FFFFFF` | Text/icon on primary action |
| `color.bid` | `#08765E` | Bid-side labels and depth |
| `color.ask` | `#B4473E` | Ask-side labels and depth |
| `color.profit` | `#08765E` | Positive P&L / gain |
| `color.loss` | `#B4473E` | Negative P&L / drawdown |
| `color.warning` | `#805600` | Caution / approaching threshold |
| `color.danger` | `#A82F28` | Critical risk / destructive action |
| `color.neutral` | `#46545B` | Neutral state |
| `color.focus-ring` | `#174F9B` | Keyboard focus outline |

#### High-contrast dark theme

| Token | Hex | Intended use |
|---|---:|---|
| `color.canvas` | `#000000` | App background |
| `color.surface` | `#080808` | Main surfaces |
| `color.surface-elevated` | `#101010` | Raised surfaces |
| `color.surface-sunken` | `#000000` | Recessed controls |
| `color.border` | `#FFFFFF` | All meaningful boundaries |
| `color.divider` | `#737373` | Secondary separators |
| `color.text-primary` | `#FFFFFF` | Main text |
| `color.text-secondary` | `#F2F2F2` | Supporting text |
| `color.text-muted` | `#E0E0E0` | Metadata |
| `color.brand` | `#FFFF00` | Strong accent |
| `color.action-primary-bg` | `#FFFF00` | Primary action fill |
| `color.action-primary-fg` | `#000000` | Text/icon on primary action |
| `color.bid` | `#00FFB2` | Bid / positive |
| `color.ask` | `#FF7A7A` | Ask / negative |
| `color.profit` | `#00FFB2` | Positive P&L |
| `color.loss` | `#FF7A7A` | Negative P&L |
| `color.warning` | `#FFFF00` | Caution |
| `color.danger` | `#FF7777` | Critical risk |
| `color.neutral` | `#F2F2F2` | Neutral state |
| `color.focus-ring` | `#FFFF00` | Keyboard focus outline |

#### High-contrast light theme

| Token | Hex | Intended use |
|---|---:|---|
| `color.canvas` | `#FFFFFF` | App background |
| `color.surface` | `#FFFFFF` | Main surfaces |
| `color.surface-elevated` | `#FFFFFF` | Raised surfaces, separated by border |
| `color.surface-sunken` | `#F2F2F2` | Recessed controls |
| `color.border` | `#000000` | All meaningful boundaries |
| `color.divider` | `#595959` | Secondary separators |
| `color.text-primary` | `#000000` | Main text |
| `color.text-secondary` | `#111111` | Supporting text |
| `color.text-muted` | `#222222` | Metadata |
| `color.brand` | `#003CFF` | Strong accent/link |
| `color.action-primary-bg` | `#000000` | Primary action fill |
| `color.action-primary-fg` | `#FFFFFF` | Text/icon on primary action |
| `color.bid` | `#005A36` | Bid / positive |
| `color.ask` | `#A50000` | Ask / negative |
| `color.profit` | `#005A36` | Positive P&L |
| `color.loss` | `#A50000` | Negative P&L |
| `color.warning` | `#6B4700` | Caution |
| `color.danger` | `#970000` | Critical risk |
| `color.neutral` | `#111111` | Neutral state |
| `color.focus-ring` | `#003CFF` | Keyboard focus outline |

### 2.2 Contrast verification samples

The following pairs were calculated using the WCAG relative-luminance contrast method. These are baseline token pairings, not a substitute for testing every real component composition, state, border, chart line, and overlay.

| Theme | Foreground on background | Ratio | Target |
|---|---|---:|---|
| Dark | Primary `#F1F4F5` on canvas `#101820` | 16.19:1 | AA normal text |
| Dark | Secondary `#B9C5CC` on canvas `#101820` | 10.16:1 | AA normal text |
| Dark | Muted `#AAB7BF` on surface `#17232D` | 7.78:1 | AA normal text |
| Dark | Bid `#48B9A0` on raised surface `#202F3B` | 5.70:1 | AA normal text |
| Dark | Ask/loss `#E18C82` on raised surface `#202F3B` | 5.40:1 | AA normal text |
| Light | Primary `#1E2930` on surface `#FBFAF6` | 14.21:1 | AA normal text |
| Light | Secondary `#46545B` on surface `#FBFAF6` | 7.50:1 | AA normal text |
| Light | Muted `#566269` on surface `#FBFAF6` | 6.01:1 | AA normal text |
| Light | Bid/profit `#08765E` on surface `#FBFAF6` | 5.34:1 | AA normal text |
| Light | Ask/loss `#B4473E` on surface `#FBFAF6` | 5.14:1 | AA normal text |
| High-contrast dark | Secondary `#F2F2F2` on black | 18.76:1 | Exceeds AA |
| High-contrast dark | Bid `#00FFB2` on `#080808` | 15.21:1 | Exceeds AA |
| High-contrast dark | Ask `#FF7A7A` on `#080808` | 7.93:1 | Exceeds AA |
| High-contrast light | Secondary `#111111` on white | 18.88:1 | Exceeds AA |
| High-contrast light | Bid `#005A36` on white | 8.35:1 | Exceeds AA |
| High-contrast light | Ask `#A50000` on white | 8.08:1 | Exceeds AA |

**Implementation gate:** run automated contrast checks against rendered component states for both themes, both contrast modes, and all supported density settings. Important UI boundaries and meaningful graphical objects must meet at least 3:1 against adjacent colors; normal text must meet at least 4.5:1. Large text may use 3:1 only when it meets the WCAG definition of large text.

### 2.3 Glass with guardrails

Glass is permitted only for floating navigation, command bars, contextual toolbars, menus, and transient overlays. It is prohibited behind dense financial data, order books, chart plots, balances, and blotters.

User preference is available in both dark and light themes:

| Setting | Overlay fill opacity | Backdrop blur | Behavior |
|---|---:|---:|---|
| `ultraclear` | 72% | 20 px | Maximum translucency; only on non-critical floating chrome |
| `default` | 84% | 16 px | Recommended baseline |
| `fully-tinted` | 94% | 8 px | Near-opaque, reduced background interference |
| `high-contrast` / `reduce-transparency` | 100% | 0 px | Fully opaque; defined border and no reliance on blur |

- Persist the preference per user, not per device, and apply it consistently to both themes.
- On surfaces where the backdrop contains moving market data, automatically enforce at least `fully-tinted`; users may still choose fully opaque.
- The setting must never lower text or control contrast below WCAG requirements.
- Do not use blur as the only separator. Add an edge, shadow, or opaque scrim as appropriate.
- Honor operating-system `prefers-reduced-transparency` where available and offer an in-product override.

### 2.4 Market and P&L semantics

- Bid/positive: teal/green + `BID` or `+` label and optional upward indicator.
- Ask/negative: muted vermilion + `ASK` or `−` label and optional downward indicator.
- Neutral: text + neutral symbol; no color inference.
- Warning: amber + explicit text (`Near daily loss limit`, `Margin elevated`).
- Critical: danger token + explicit consequence and affected scope.
- P&L values must include sign, currency, and the selected period/context where ambiguous. Do not use green/red backgrounds across whole cards by default.

## 3. Typography system

### 3.1 Typeface pairing

- **UI / editorial:** `IBM Plex Sans` variable, with system fallback `Inter`, then `system-ui`, sans-serif.
- **Financial data:** `IBM Plex Mono`, with fallback `ui-monospace`, `SFMono-Regular`, `Consolas`, monospace.
- Use a single typography family per semantic role. Do not introduce a third display face inside the trading workspace.
- Self-host licensed/approved font assets and subset only when language coverage is verified. Provide Arabic coverage and bidirectional layout testing before enabling Arabic localization in production.

### 3.2 Type scale

| Token | Size / line height | Weight | Usage |
|---|---|---:|---|
| `type.display` | 32 / 40 px | 600 | Portfolio headline / section hero only |
| `type.h1` | 24 / 32 px | 600 | Screen title |
| `type.h2` | 20 / 28 px | 600 | Major panel heading |
| `type.h3` | 16 / 24 px | 600 | Card / table group heading |
| `type.body` | 14 / 20 px | 400 | Standard UI text |
| `type.body-strong` | 14 / 20 px | 600 | Emphasis, labels |
| `type.label` | 12 / 16 px | 600 | Field labels, dense metadata |
| `type.caption` | 12 / 16 px | 400 | Secondary metadata; never the sole carrier of critical information |
| `type.numeric-lg` | 28 / 36 px | 500 | Headline balance / P&L |
| `type.numeric-md` | 16 / 24 px | 500 | Prices / key metrics |
| `type.numeric-sm` | 12 / 16 px | 500 | Order book / compact tables |

### 3.3 Numeric and optical rules

- Financial values use lining, tabular numerals: `font-variant-numeric: lining-nums tabular-nums;`.
- Use `IBM Plex Mono` for prices, quantities, timestamps, order IDs, spreads, percentages, and P&L. Use `IBM Plex Sans` for labels and prose.
- Align numeric table columns on the decimal point where the data type supports it; right-align all other numeric columns.
- Reserve width for the maximum expected value and currency suffix to prevent layout shifts.
- Use a minus sign (`−`) rather than a hyphen for negative values. Always show explicit sign for P&L deltas.
- Do not animate numeric values with rolling odometers. Use a restrained cross-fade or a 1-frame background tint to acknowledge an update without moving surrounding content.
- Minimum critical data size is 12 px in desktop dense mode; mobile critical data should be 13 px or larger. Users can increase type scale without clipping or losing actions.

## 4. Spatial system, layout, elevation, and shape

### 4.1 Grid and spacing

Use a 4 px base unit with an 8 px primary rhythm. Values between these increments are allowed only for optical alignment or chart-specific plotting geometry.

| Token | Value | Typical use |
|---|---:|---|
| `space.0` | 0 | Flush alignment |
| `space.1` | 4 px | Icon/text micro-gap |
| `space.2` | 8 px | Dense component gap |
| `space.3` | 12 px | Compact field padding |
| `space.4` | 16 px | Default component padding |
| `space.5` | 20 px | Section rhythm |
| `space.6` | 24 px | Card padding / content group |
| `space.8` | 32 px | Major section gap |
| `space.10` | 40 px | Editorial separation |
| `space.12` | 48 px | Page-level separation |

### 4.2 Radius hierarchy

Keep radii restrained and architectural. Avoid pill-shaped cards and excessive rounding.

- `radius.xs`: 2 px — tags, micro controls.
- `radius.sm`: 4 px — inputs, compact buttons, table selection.
- `radius.md`: 6 px — standard cards and panels.
- `radius.lg`: 8 px — dialogs, larger floating surfaces.
- `radius.pill`: 999 px — status dot container only; not general buttons.

### 4.3 Elevation

Prefer border and tonal separation over shadow. Shadows are reserved for surfaces that float above data.

- `elevation.0`: none — tables, charts, normal panels.
- `elevation.1`: `0 1px 2px rgba(0,0,0,.12)` — subtle card separation in light theme.
- `elevation.2`: `0 8px 24px rgba(0,0,0,.18)` — floating toolbar / popover.
- `elevation.3`: `0 18px 48px rgba(0,0,0,.26)` — modal confirmation / critical overlay.
- Dark theme must use border + tonal surface changes; do not rely on deep black shadows against dark backgrounds.

### 4.4 Density as a dial

Density is a user-level workspace preference with two named modes. It changes layout metrics, not component identity, data, semantics, or action availability.

| Attribute | Focused / low density | Command / high density |
|---|---:|---:|
| Panel padding | 20–24 px | 12–16 px |
| Standard row height | 44–48 px | 28–32 px |
| Table header height | 40 px | 30 px |
| Control height | 40 px | 32 px (never below 24 px target) |
| Chart toolbar | Full labels + icons | Compact labels / icons with accessible names |
| Default visible columns | Core columns | User-selected extended columns |
| Panel separation | More whitespace | Tighter 8 px rhythm |
| Chart grid | 1–2 primary charts | 2–6 synchronized charts, subject to viewport |

- The density control is available in workspace settings and the workspace header.
- Preserve the same keyboard navigation model and accessible names in both modes.
- Compact icon-only controls require tooltips on hover/focus and accessible labels.
- Column hiding must never hide critical risk warnings or order lifecycle state.
- Density changes must not change order ticket values or submit state.

## 5. Responsive and adaptive layout system

Use CSS Grid, flex constraints, and container queries. Avoid hard-coded desktop widths as the only layout strategy. The viewport breakpoints below are starting points; panel composition should also respond to available container width.

| Layout tier | Starting width | Composition |
|---|---:|---|
| Ultra-wide desk | ≥ 1600 px | Persistent nav + watchlist + chart canvas + depth/order book + full blotter; optional secondary chart |
| Desktop | 1280–1599 px | Persistent nav + collapsible watchlist + primary chart + order book; blotter below |
| Laptop | 1024–1279 px | Nav + main chart; watchlist becomes collapsible; depth and order book become tabbed or dockable |
| Tablet / narrow | 768–1023 px | Main instrument view; watchlist and blotter use drawers; depth/order book use tabs |
| Compact mobile | < 768 px | Single-column instrument flow, bottom navigation, compact lists, one primary action at a time |
| Foldable / dual-width | ≥ 720 px usable pane width | Split list/detail when each pane meets minimum readable width; respect hinge/fold safe areas |

**Adaptive behavior rules**

- Never shrink a dense table until columns become unreadable. Hide lower-priority columns behind a detail view or horizontal overflow with a visible affordance.
- Watchlist transitions from side rail/list to full-screen compact list, then to split pane when width permits.
- The order ticket transitions from floating panel (desktop) to bottom sheet (tablet) to dedicated route/screen or modal sheet (mobile).
- On split-pane devices, list selection opens detail in the adjacent pane without destroying list scroll position.
- Use `env(safe-area-inset-*)` around mobile and foldable chrome; avoid critical controls near the hinge.
- Keep one persistent state model for selected account, instrument, timeframe, chart overlays, ticket draft, active blotter tab, and filters.
- Support keyboard reflow and 200% text zoom without clipping primary actions.

## 6. Motion and feedback language

Motion is functional: it explains spatial change, acknowledges input, and communicates state. It must not make financial data harder to read or imply a guaranteed fill.

| Interaction | Duration / behavior | Rule |
|---|---|---|
| Hover / focus | 80–120 ms | Color/border change only; no scale bounce |
| Numeric tick | 100–160 ms | Cross-fade or brief row tint; no layout movement |
| Panel dock / undock | 220–280 ms | Spring-like settle; preserve panel identity and focus |
| Drawer / sheet | 180–240 ms | Translate with opacity; focus moves into opened surface |
| Confirmation card reveal | 140–180 ms | Single edge emphasis; never a repeated pulse |
| Success acknowledgement | 160–220 ms | Brief icon/state transition after authoritative response |
| Error / reject | Immediate state change | Persistent text explanation; no shake-only error |

- Support `prefers-reduced-motion`: remove non-essential movement, springs, and numeric transitions; preserve state changes and status text.
- Never blink, flash, pulse, or animate profit/loss continuously.
- Do not animate chart history as if new data arrived. New market data should be indicated with a subtle edge marker and timestamp.
- A loading indicator must not be confused with order acceptance. Use explicit lifecycle language.

## 7. Core component inventory and contracts

Every shared component documents semantic purpose, anatomy, states, keyboard behavior, responsive behavior, and data freshness. Component state is explicit, not inferred from color alone.

### 7.1 Order Entry Ticket

**Anatomy:** instrument + account context; bid/ask quote summary; side selector; order type; quantity; price/trigger inputs; time-in-force; attached stop-loss and take-profit; margin / estimated risk summary; primary stage button.

**Rules:**
- Default to no side selected unless the product has a deliberate, user-approved last-used preference; never default a live order to submit-ready.
- Present buy/sell as labelled segmented controls; include price and spread context.
- Show unit, lot, contract, and currency semantics directly beside the field.
- Recalculate estimated margin and risk when a material parameter changes. Mark estimates as estimates and show assumptions.
- Validation is inline, field-associated, and announced to assistive technology.
- The stage button opens the confirmation card; it does not submit.

**States:**
- `default`: empty or loaded from user-staged values; account and environment visible.
- `hover`: border emphasis only.
- `active`: visible focus ring and current field value.
- `loading`: only for quote/risk refresh; preserve inputs and label the refreshed calculation.
- `error`: field-specific error plus summary; prevent progression if required validation fails.
- `disabled`: explain why (e.g. stale quote, no trading permission, market closed, connection unavailable).

### 7.2 Live Depth Chart / Order Book

**Anatomy:** price ladder, bid size, ask size, cumulative depth, spread, last update timestamp, venue/broker source indicator where available.

**Rules:**
- Use a fixed-width numeric column and consistent row height. Align price precision to instrument tick size.
- Encode side with semantic color plus `BID`/`ASK` labels or accessible column headers. A heat band is supplementary, never the only information.
- Highlight best bid and best ask with a border/marker, not a saturated full-row glow.
- Stale or disconnected depth must be explicitly labelled and visually de-emphasized; do not present stale data as live.
- Provide an accessible table/list alternative for screen readers; canvas-only rendering is insufficient.

**States:** `live`, `stale`, `disconnected`, `loading`, `empty`, `error`. Hover may reveal row details; active row selection stages a price but never submits an order.

### 7.3 Multi-Axis Financial Chart

**Anatomy:** plot area, price axis, time axis, volume or secondary axis, crosshair, selected timeframe, overlays/indicators, event markers, quote freshness, chart source.

**Rules:**
- Use opaque chart canvas. Use restrained grid lines and high-contrast axis labels.
- Provide separate, clearly labelled axes for price, volume, and indicators; do not combine unrelated scales invisibly.
- Crosshair readout includes timestamp, OHLC, volume, and selected indicator values as applicable.
- Drawing tools are staged edits. Any action that creates/modifies a live broker-side order requires the order ticket and confirmation card.
- Keyboard alternatives must exist for timeframe selection, series visibility, and chart navigation; expose a tabular data summary when practical.

**States:** `loading`, `live`, `stale`, `no-history`, `partial-history`, `error`, plus overlays `crosshair`, `annotation-selected`, and `drawing-mode`.

### 7.4 Data Table / Blotter

**Anatomy:** caption, column headers with sort state, row selection, status, numerical columns, pagination/virtualization, filter controls, empty/error states.

**Rules:**
- Use semantic table markup for static/accessible tabular data. For virtualization, preserve row/column headers and screen-reader position.
- Right-align numerics; use tabular numerals; keep row status text explicit.
- Do not rely on colored row fills to indicate filled/rejected/open/closed.
- Sorting state must be conveyed with text or icon plus accessible description.
- Preserve user filters and selected row when switching density or viewport.
- Bulk actions display the count and exact scope in the confirmation card.

**States:** `default`, `hover`, `selected`, `sorted`, `loading`, `empty`, `partial`, `error`, `disabled`.

### 7.5 Status Badge

Use compact label + optional icon + semantic token. Status copy is controlled vocabulary. Examples: `LIVE`, `DEMO`, `CONNECTED`, `STALE QUOTE`, `OPEN`, `PARTIALLY FILLED`, `REJECTED`, `RISK WARNING`.

Badges must meet text contrast and remain understandable without color. Do not use badges for decorative metadata.

### 7.6 AI Agent Confirmation Card

The card is a safety-critical component, not a generic chat bubble. It is rendered from a typed action proposal, not free-form assistant prose.

**Required anatomy:**
1. Action heading (`Review proposed order`, `Review stop-loss change`, `Review liquidation`).
2. Account and environment (`LIVE` / `DEMO`) with masked account label.
3. Instrument and action side.
4. Exact current and proposed parameters.
5. Quantity, order type, execution condition, and time-in-force.
6. Current exposure and projected exposure after action.
7. Margin impact and risk estimate with assumptions / limitations.
8. Quote and calculation timestamp, data freshness, source/provenance.
9. AI reasoning summary with expandable evidence, assumptions, and rejected alternatives.
10. Primary action (`Confirm and submit`) and secondary action (`Cancel`) with equal clarity; destructive changes use explicit wording.

**Rules:**
- The primary action is disabled until data, permissions, and risk checks required by the product are valid.
- The card shows an immutable summary of the proposal version. If any value changes, create a new proposal revision and require a new confirmation.
- Do not preselect the primary action or make Enter submit from an unrelated field. Focus order begins at the card heading and ends at the cancel/confirm actions in a logical sequence.
- Use a second deliberate confirmation for unusually consequential actions if risk policy requires it; do not make repeated confirmation the default for normal orders.
- After confirmation, lock the card and show `Submitting`. Only an authoritative broker/API response can move it to `Accepted`, `Partially filled`, or `Rejected`.
- If the result is unknown, preserve the exact request reference and show `Unknown — verify with broker`; do not retry automatically.

**States:**
- `proposal`: reviewable; no action has been sent.
- `validating`: risk/permission/quote checks are running; actions locked.
- `blocked`: named reason, no submit path.
- `ready`: final values and timestamps are visible; confirm is enabled.
- `submitting`: immutable; duplicate click blocked.
- `accepted` / `partially-filled` / `rejected` / `cancelled`: authoritative status and reference.
- `unknown`: reconciliation required; no automatic retry.
- `expired`: quote/proposal freshness window elapsed; regenerate and review.

### 7.7 Component state matrix

| State | Visual treatment | Behavior |
|---|---|---|
| Default | Opaque surface, semantic border | Normal operation |
| Hover | Border/text emphasis | No data or action mutation |
| Active / focus | 2 px focus ring with offset | Keyboard-operable, visible focus |
| Loading | Stable skeleton or inline spinner + label | Preserve entered data; no false success |
| Error | Danger icon + text + field association | Explain cause and recovery; retain safe draft |
| Disabled | Muted but readable + reason available | No activation; explain permission/state blocker |

## 8. Iconography and illustration language

### 8.1 Bespoke icon system

Create an original monoline/duotone icon set designed on a 24 × 24 px grid, with optical masters for 16 px and 14 px toolbar use.

- Default stroke: 1.75 px at 24 px; round joins; restrained corner radii.
- 16 px toolbar master: 1.5 px stroke with simplified internal geometry.
- 14 px master: remove non-essential interior detail; do not merely scale the 24 px artwork.
- Duotone fill is limited to one 10–15% tint region; primary outline remains semantic foreground.
- Core set: overview, watchlist, chart, depth, order ticket, positions, orders, history, alerts, risk, analytics, copilot, account, settings, connection, clock, refresh, expand, dock, filter, sort, export, help, warning, success, close, lock, and audit/provenance.
- All icons require a named accessible label unless paired with visible text.
- Never use icon-only color semantics for bid/ask, profit/loss, or environment.

### 8.2 Editorial illustration system

**Style:** architectural isometric linework blended with precision-instrument diagrams, muted blueprint notation, and restrained brushed-metal or paper grain. Illustrations should feel authored by a technical illustrator, not generated as generic AI decoration.

**Visual rules:**
- Two-dimensional linework with occasional isometric construction; consistent 1–2 px stroke hierarchy.
- Palette limited to slate, warm stone, muted teal, and a small amount of signal amber.
- One dominant object per illustration: a calibrated instrument, layered platform, measured corridor, bridge, or mechanical aperture.
- Use labels only when the asset is an explanatory diagram; avoid decorative pseudo-text.
- Keep detail away from the central subject and preserve negative space for UI copy.
- Avoid mascots, glowing brains, rockets, coins, floating candlesticks, purple gradients, and fake trading screens with illegible data.

**Ready-to-use image generation prompts**

1. **Empty watchlist / no instruments**
   > Create a premium editorial illustration for an institutional trading platform: a single precision-machined instrument rail with three empty calibrated slots, drawn in restrained architectural isometric linework. Warm alabaster paper background, graphite/slate outlines, one muted teal accent, very subtle paper grain, generous negative space on the left for interface copy, crisp technical-illustration craft, no words, no logos, no people, no coins, no candlesticks, no glow, no gradients. Wide 3:2 composition.

2. **Account verification / identity and permissions**
   > Create a calm, trustworthy editorial illustration showing a secure document aperture and a precisely aligned verification frame, rendered as architectural technical linework with subtle brushed-metal texture. Warm stone and slate palette, restrained muted teal confirmation detail, neutral studio lighting, clear silhouette, no padlock cliché, no shield mascot, no text, no logo, no human face, no glow. 4:3 composition with clear whitespace.

3. **AI insight / explainable analysis**
   > Create an abstract precision-instrument diagram: several transparent-looking but fully opaque technical plates arranged in measured layers, each connected by fine blueprint leader lines to a central decision point. Institutional editorial style, graphite linework, slate, warm paper, restrained teal and amber markers, tactile print grain, no brain imagery, no robot, no neon, no text, no financial chart labels. 16:9 landscape.

4. **Risk and drawdown education**
   > Create a sophisticated technical illustration of a measured retaining structure with graduated calibration marks and a clearly defined safety boundary, symbolizing risk limits and controlled drawdown. Architectural section drawing, precise line weights, warm alabaster and charcoal, one muted amber warning marker and a subtle teal safe zone. No people, no coins, no shields, no alarm graphics, no text. 3:2 landscape.

5. **Empty reports / portfolio history**
   > Create a restrained editorial still life of a folded technical report sheet, a fine mechanical divider, and a precision scale on a warm stone desk. Soft natural side light, tactile paper grain, muted slate, graphite, and a small teal accent. Composition should suggest careful measurement and record keeping, with broad negative space for UI copy. No readable writing, no logos, no charts, no screens, no glossy luxury cliché. 4:3 composition.

**Asset production note:** Use generated imagery as illustrative support only. Actual prices, risk curves, account data, and chart series must be rendered from real application data using native chart components—not painted into illustrations.

### 8.3 Photography and surface texture

- Use authentic architectural or macro photography: stone, brushed aluminum, machined edges, paper, glass with controlled reflections, and quiet modern interiors.
- Favor directional daylight, honest material texture, neutral color temperature, and human-scale framing. Avoid generic trading-floor stock photos and staged people pointing at monitors.
- Use photography on login, account/profile, onboarding, and marketing surfaces—not behind the live trading canvas.
- Grain is subtle and static, typically 1–2% opacity; do not animate texture or place it over small text.
- Keep image luminance and crop stable behind form fields; provide an opaque form surface and a solid fallback when images fail to load.

## 9. Screen mockups and interaction specifications

The wireframes below show component placement and hierarchy, not final pixel dimensions. All panels use the shared tokens and components above.

### 9.1 Primary Trading Workspace — Desktop

#### Focused / low-density mode

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ AIRBASE  Trader Pro     Account: Main • LIVE     ● Connected   Quotes 250 ms   [Focused ▾] [Dark ▾] [Profile] │
├──────┬─────────────────────────────┬──────────────────────────────────────────────────────────┬──────────────┤
│ NAV  │ WATCHLIST                  │ EUR/USD   1.08426  +0.0012  Spread 0.8  • Live             │ MARKET DEPTH │
│      │ Search instruments         │ [1m] [5m] [15m] [1h] [4h] [1D] [Indicators] [Draw]         │              │
│ Home │ ┌────────────────────────┐  │ ┌──────────────────────────────────────────────────────┐ │  ASK         │
│ Chart│ │ EUR/USD     1.08426    │  │ │                                                      │ │  1.08430     │
│ Risk │ │ GBP/USD     1.27108    │  │ │              PRIMARY PRICE CHART                    │ │  1.08429     │
│ AI   │ │ XAU/USD  2,0xx.xx      │  │ │      price / time / crosshair / event markers      │ │  ─────────   │
│ ...  │ │ + Add instrument       │  │ │                                                      │ │  BID         │
│      │ └────────────────────────┘  │ └──────────────────────────────────────────────────────┘ │  1.08426     │
│      │                             │  Volume • RSI • selected indicator                       │ │              │
│      │                             │                                                          │ │ Spread 0.8  │
│      │                             │  POSITIONS | OPEN ORDERS | HISTORY                       │ │ Source / age │
│      │                             │  ┌──────────────────────────────────────────────────────┐ │              │
│      │                             │  │ Instrument | Side | Size | Entry | P&L | SL | Status  │ │              │
│      │                             │  │ ...                                                  │ │              │
│      │                             │  └──────────────────────────────────────────────────────┘ │              │
├──────┴─────────────────────────────┴──────────────────────────────────────────────────────────┴──────────────┤
│ Floating Execution Ticket (docked edge / user position): instrument • side • quantity • risk • Stage review   │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Information hierarchy:** account/environment and connection state first; instrument and quote second; chart third; order book fourth; positions/orders fifth; execution ticket is a staged floating control. P&L must never visually dominate account risk status.

**Interaction flow:** select instrument → inspect chart/depth → open ticket → enter side/size/protection → view recalculated risk → `Review order` → inspect confirmation card → `Confirm and submit` → authoritative lifecycle state in blotter.

#### Command / high-density mode

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ AIRBASE  LIVE • Main Account   ● API OK   Quote age 180 ms   [COMMAND ▾]   [Workspace] [Alerts] [Profile]        │
├──────┬───────────────────────┬────────────────────────────────────────────────┬────────────────────────────────┤
│ NAV  │ WATCHLIST             │ CHART GRID                                     │ DEPTH / TICKET                 │
│      │ EUR/USD 1.08426       │ ┌──────────────────────────┬─────────────────┐ │ Order book                     │
│      │ GBP/USD 1.27108       │ │ EUR/USD 15m              │ │ EUR/USD 1h     │ │ ASK  price    size  cum        │
│      │ XAU/USD 2,0xx.xx      │ │ OHLC + volume            │ │ structure      │ │ ...                            │
│      │ US500  6,xxx.xx       │ ├──────────────────────────┴─────────────────┤ │ BID  price    size  cum        │
│      │ ...                  │ │ RSI / MACD / synchronized crosshair        │ │ ...                            │
│      │                      │ └────────────────────────────────────────────┘ │ Spread / source / freshness    │
│      │                      │ ┌────────────────────────────────────────────┐ │ Ticket (compact)              │
│      │                      │ │ SECONDARY CHART / WATCHED INSTRUMENT       │ │ Buy / Sell • type • qty        │
│      │                      │ └────────────────────────────────────────────┘ │ SL / TP • margin • Review      │
├──────┴───────────────────────┴────────────────────────────────────────────────┴────────────────────────────────┤
│ POSITIONS / OPEN ORDERS / FILLS / AUDIT — compact row set, pinned risk columns, filters, export, status text      │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Command-mode rules:** chart grids are user-configurable and capped by readability; use a compact dock rather than a floating ticket when the grid is full. Keep pinned instrument, side, quantity, risk, and lifecycle columns visible. The blotter can be resized but cannot obscure global risk warnings.

### 9.2 AI Trade Copilot and confirmation flow

**Placement:** right-side dock on desktop; full-height sheet on tablet; dedicated route/screen on compact mobile. It must not cover the primary quote, environment label, or existing risk warning.

```text
┌──────────────────────────────────────────────────────────────────┐
│ TRADE COPILOT                                      [Close] [⋯]     │
├──────────────────────────────────────────────────────────────────┤
│ Ask about this account, position, or market                       │
│ [What is my EUR/USD exposure if price falls 0.5%?        ] [Send]  │
│                                                                  │
│ ANALYSIS                                                        │
│ Current exposure: ...      Projected exposure: ...               │
│ Estimated margin impact: ...    Daily loss headroom: ...         │
│ [Mini chart: current vs scenario]                                 │
│                                                                  │
│ SHOW YOUR WORK  [Expand evidence ▾]                               │
│ • Data source + quote timestamp                                   │
│ • Formula / assumptions / excluded factors                        │
│ • Risk rule evaluated and result                                  │
│ • Model / analysis version                                         │
│                                                                  │
│ PROPOSED ACTION (not submitted)                                   │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ Review proposed order                         LIVE • Main     │ │
│ │ EUR/USD  BUY   Market   10,000 units                           │ │
│ │ Stop loss: 1.08000   Take profit: 1.09000                      │ │
│ │ Est. margin: ...     Est. worst-case loss: ...                 │ │
│ │ Quote age: 180 ms     Proposal: v3                             │ │
│ │ [Cancel]                     [Review and confirm →]            │ │
│ └──────────────────────────────────────────────────────────────┘ │
│                                                                  │
│ [Ask a follow-up…]                                               │
└──────────────────────────────────────────────────────────────────┘
```

**Agent flow:**

1. Trader asks a question. Copilot identifies the account, instrument, and time horizon; it asks for missing material inputs rather than fabricating them.
2. Analysis shows current state, scenario state, formula/assumptions, data sources, quote age, and model/analysis version.
3. If an action is proposed, the system creates a structured proposal payload. Narrative text is explanatory only; it is not executable.
4. Confirmation card renders exact proposed/current values, risk and margin impact, account/environment, data freshness, and provenance.
5. Trader explicitly confirms or cancels. The submit button is disabled until required risk, permission, account, and freshness checks pass.
6. The card transitions according to the authoritative order lifecycle. Unknown result enters reconciliation; no automatic retry.

**Copilot trust states:** `informational`, `analysis-running`, `proposal-created`, `awaiting-review`, `blocked`, `submitting`, `accepted`, `partially-filled`, `rejected`, `unknown`, `expired`. Each state has text, icon, timestamp, and an accessible announcement.

### 9.3 Portfolio Analytics and Risk Overview

**Page objective:** help a funded trader understand capital preservation, performance quality, and compliance before drilling into individual positions.

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ PORTFOLIO & RISK    Account: Main • LIVE     As of 14:32:08 UTC+2     [Today ▾] [Export] [Methodology]      │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ EQUITY       DAILY P&L       DRAWDOWN       SHARPE       MARGIN USED       DAILY LOSS HEADROOM              │
│ 12,450.20    +184.20         2.1% / 5%      1.42         23.4%             1,025.00                          │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ EQUITY CURVE (dominant, 8 columns)                          │ RISK LIMITS (4 columns)                        │
│ ┌────────────────────────────────────────────────────────┐ │ ┌────────────────────────────────────────────┐ │
│ │ Equity over time • benchmark • deposits/withdrawals    │ │ Daily loss limit  [2.1% / 5%]               │ │
│ │ drawdown band / period selector / annotations         │ │ Max drawdown      [3.4% / 8%]               │ │
│ └────────────────────────────────────────────────────────┘ │ Margin utilization / concentration           │
├─────────────────────────────────────────────────────────────┴───────────────────────────────────────────────┤
│ ASSET ALLOCATION (4)        │ PERFORMANCE QUALITY (4)       │ COMPLIANCE & PROVENANCE (4)                    │
│ class / currency / region   │ win rate / expectancy         │ policy checks / audit trail / data quality   │
│ concentration warnings      │ profit factor / Sharpe         │ broker reconciliation / calculation time    │
├─────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ OPEN RISK & EXPOSURE: instrument • net exposure • stop distance • scenario loss • concentration contribution │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Metric treatment:** every KPI has definition, period, currency, and timestamp accessible from a methodology affordance. Sharpe ratio must show the calculation convention, annualization, risk-free-rate assumption, and sample period. Drawdown shows peak-to-trough method and threshold. Equity curve distinguishes trading P&L from deposits/withdrawals. Estimates and broker-reported facts are visually distinguished.

**Compliance/provenance panel:** show account verification status, permission scope, broker sync age, audit log availability, risk-rule version, and calculation provenance. Do not claim “compliant” from a decorative green check; each indicator links to evidence or a precise status detail.

### 9.4 Adaptive Mobile Companion

#### Compact mobile (< 768 px)

```text
┌──────────────────────────────────────┐
│ AIRBASE       LIVE • Main     ●       │
│ Equity 12,450.20     Day +184.20      │
├──────────────────────────────────────┤
│ WATCHLIST / POSITIONS / ALERTS        │
│ EUR/USD   1.08426   +0.0012           │
│ GBP/USD   1.27108   −0.0004           │
│ XAU/USD   2,0xx.xx  +...              │
│ ...                                  │
├──────────────────────────────────────┤
│ SELECTED: EUR/USD                    │
│ 1.08426    Spread 0.8   Quote 180 ms │
│ ┌──────────────────────────────────┐ │
│ │ Compact chart / timeframe        │ │
│ └──────────────────────────────────┘ │
│ Positions 2 • Open orders 1          │
│ Risk headroom ...                    │
│ [Open ticket]                        │
├──────────────────────────────────────┤
│ Home       Markets      Risk    More │
└──────────────────────────────────────┘
```

#### Foldable / regular-width split pane

```text
┌───────────────────────────────────────────────────────────────────┐
│ AIRBASE  LIVE • Main     Equity 12,450.20     Alerts 2              │
├──────────────────────────────┬────────────────────────────────────┤
│ WATCHLIST                    │ EUR/USD                             │
│ Search                       │ 1.08426  +0.0012   Spread 0.8       │
│ EUR/USD  1.08426              │ ┌────────────────────────────────┐ │
│ GBP/USD  1.27108              │ │ Responsive chart               │ │
│ XAU/USD  2,0xx.xx             │ └────────────────────────────────┘ │
│ Positions                    │ Exposure / risk headroom            │
│ Alerts                       │ [Open ticket] [Set alert]           │
├──────────────────────────────┴────────────────────────────────────┤
│ Bottom sheet / detail route: ticket, confirmation, alert settings  │
└───────────────────────────────────────────────────────────────────┘
```

**Mobile rules:**
- Preserve selected instrument, filters, ticket draft, and alert form if the user rotates or unfolds the device.
- Use a 44 px preferred touch target; never below WCAG 2.2 AA's 24 × 24 CSS px minimum except where a documented exception applies.
- Quick-execute is a shortcut to stage a ticket, not a one-tap market submission. The confirmation card remains mandatory.
- Keep account/environment and connection state persistent at the top of the screen.
- Alert creation, edit, and delete actions show exact instrument, trigger condition, and notification destination before commit.
- On compact widths, prioritize monitoring, exposure, and alerts; do not force a full desktop order book into a narrow column.

## 10. Accessibility and localization requirements

- Target WCAG 2.2 AA for all production routes and states.
- Text contrast: at least 4.5:1 for normal text; 3:1 for large text.
- Non-text contrast: at least 3:1 for meaningful controls, component boundaries, and graphical information required to understand the interface.
- Pointer targets: at least 24 × 24 CSS px or satisfy a documented WCAG exception; use 44 × 44 px as the mobile design target.
- Focus: visible, high-contrast 2 px outline with 2 px offset; not obscured by sticky bars, drawers, or dialogs. Focus order follows the visual and task order.
- Keyboard: all workflows operable without pointer-only drag; chart functions have keyboard alternatives; dialogs trap focus and restore it to the invoking control.
- Screen readers: use landmarks, headings, real labels, table semantics, `aria-live="polite"` for non-urgent quote/status changes, and assertive announcements only for urgent risk or blocking errors.
- Avoid announcing every high-frequency tick. Batch announcements and provide a user-configurable spoken-quote mode.
- Support text zoom to 200%, user font scaling, reduced motion, reduced transparency, and forced-colors/high-contrast modes.
- Do not use color as the only indication of state; add text labels, signs, patterns, or icons.
- Internationalization: use locale-aware number/date/currency formatting; preserve unambiguous decimal and thousands separators; test RTL layout, Arabic numerals preferences, mixed-direction identifiers, and instrument symbols before shipping Arabic UI.

## 11. Content and microcopy standards

- Use direct, literal verbs: `Review order`, `Confirm and submit`, `Cancel order`, `Modify stop-loss`, `Close position`.
- Avoid ambiguous labels: `Go`, `Done`, `Proceed`, or `Execute` without object/context.
- Show the reason for a blocked action next to the action, not only in a toast.
- Use explicit time zones for timestamps when user locale may be ambiguous; show quote age in addition to absolute time for live market data.
- Distinguish `Estimated`, `Broker-reported`, `Calculated`, and `Unavailable` values.
- On errors, state what happened, whether an order may have been sent, and the safest next step. Never claim failure if the broker outcome is unknown.

## 12. Design QA and release gates

A screen is not design-complete until all of the following pass:

1. Dark, light, high-contrast dark, and high-contrast light themes reviewed.
2. Focused and Command density reviewed using identical component data.
3. Desktop, laptop, compact mobile, and foldable/split-pane layouts reviewed.
4. Every component state reviewed: default, hover, active/focus, loading, error, disabled, and where applicable stale/unknown/expired.
5. Contrast test run against rendered compositions, including overlays and focus states.
6. Keyboard-only and screen-reader walkthrough completed for order staging, confirmation, rejection, and unknown-result recovery.
7. 200% text zoom and reduced-motion/reduced-transparency settings verified.
8. AI proposal provenance, risk assumptions, quote age, and immutable proposal version displayed.
9. Duplicate submit prevention and unknown broker result handling tested in UX prototypes against engineering behavior.
10. No chart, illustration, or animation suggests that a trade was accepted before an authoritative state transition.

## 13. Implementation notes for design and AI coding agents

- Treat this file as the design source of truth. If a component conflicts with a token or safety rule, follow the token/safety rule and raise a design-system change request.
- Implement tokens as CSS custom properties or an equivalent typed theme object. Do not scatter hex values in component styles.
- Components consume semantic tokens (`color.text-primary`) rather than raw palette labels (`slate-900`).
- Separate `marketDataState`, `accountEnvironment`, `orderLifecycleState`, and `proposalState`; do not combine them into a generic `status` boolean.
- Keep proposal data immutable after the trader opens the final confirmation card. A changed field creates a new proposal revision.
- Every displayed numeric value must carry unit, currency, precision, and provenance metadata in the data model where relevant.
- Use real accessible HTML semantics wherever possible. Canvas charts require an accessible companion representation.
- Do not invent broker capabilities, execution guarantees, or regulatory/compliance claims in UI copy. Mark unsupported values as unavailable and verify broker-specific behavior against the broker specification.

## 14. Machine-readable token and component contract

The following JSON is a compact context block for tooling. The tables above remain the human-readable design rationale and behavioral specification.

```json
{
  "product": "airbase-trader-pro",
  "designSystemVersion": "1.0.0",
  "accessibility": {
    "target": "WCAG-2.2-AA",
    "normalTextContrast": 4.5,
    "largeTextContrast": 3.0,
    "nonTextContrast": 3.0,
    "minimumPointerTargetCssPx": 24,
    "preferredMobileTargetCssPx": 44,
    "colorIsSoleStatusSignal": false
  },
  "themes": {
    "dark": {
      "canvas": "#101820",
      "surface": "#17232D",
      "surfaceElevated": "#202F3B",
      "surfaceSunken": "#0C141B",
      "border": "#667985",
      "divider": "#3B4A55",
      "textPrimary": "#F1F4F5",
      "textSecondary": "#B9C5CC",
      "textMuted": "#AAB7BF",
      "brand": "#B8D3C9",
      "actionPrimaryBg": "#B8D3C9",
      "actionPrimaryFg": "#10231D",
      "bid": "#48B9A0",
      "ask": "#E18C82",
      "profit": "#48B9A0",
      "loss": "#E18C82",
      "warning": "#E8BA65",
      "danger": "#F08D83",
      "neutral": "#B9C5CC",
      "focusRing": "#D7E8E1"
    },
    "light": {
      "canvas": "#F3F0E9",
      "surface": "#FBFAF6",
      "surfaceElevated": "#FFFFFF",
      "surfaceSunken": "#E8E4DA",
      "border": "#77766F",
      "divider": "#D7D2C8",
      "textPrimary": "#1E2930",
      "textSecondary": "#46545B",
      "textMuted": "#566269",
      "brand": "#1F6658",
      "actionPrimaryBg": "#1F6658",
      "actionPrimaryFg": "#FFFFFF",
      "bid": "#08765E",
      "ask": "#B4473E",
      "profit": "#08765E",
      "loss": "#B4473E",
      "warning": "#805600",
      "danger": "#A82F28",
      "neutral": "#46545B",
      "focusRing": "#174F9B"
    },
    "highContrastDark": {
      "canvas": "#000000",
      "surface": "#080808",
      "surfaceElevated": "#101010",
      "surfaceSunken": "#000000",
      "border": "#FFFFFF",
      "divider": "#737373",
      "textPrimary": "#FFFFFF",
      "textSecondary": "#F2F2F2",
      "textMuted": "#E0E0E0",
      "brand": "#FFFF00",
      "actionPrimaryBg": "#FFFF00",
      "actionPrimaryFg": "#000000",
      "bid": "#00FFB2",
      "ask": "#FF7A7A",
      "profit": "#00FFB2",
      "loss": "#FF7A7A",
      "warning": "#FFFF00",
      "danger": "#FF7777",
      "neutral": "#F2F2F2",
      "focusRing": "#FFFF00"
    },
    "highContrastLight": {
      "canvas": "#FFFFFF",
      "surface": "#FFFFFF",
      "surfaceElevated": "#FFFFFF",
      "surfaceSunken": "#F2F2F2",
      "border": "#000000",
      "divider": "#595959",
      "textPrimary": "#000000",
      "textSecondary": "#111111",
      "textMuted": "#222222",
      "brand": "#003CFF",
      "actionPrimaryBg": "#000000",
      "actionPrimaryFg": "#FFFFFF",
      "bid": "#005A36",
      "ask": "#A50000",
      "profit": "#005A36",
      "loss": "#A50000",
      "warning": "#6B4700",
      "danger": "#970000",
      "neutral": "#111111",
      "focusRing": "#003CFF"
    }
  },
  "glass": {
    "allowedSurfaces": ["floating-navigation", "toolbar", "popover", "transient-overlay"],
    "forbiddenSurfaces": ["chart", "order-book", "financial-table", "blotter", "balance", "risk-panel"],
    "modes": {
      "ultraclear": { "opacity": 0.72, "blurPx": 20 },
      "default": { "opacity": 0.84, "blurPx": 16 },
      "fullyTinted": { "opacity": 0.94, "blurPx": 8 },
      "highContrastOrReducedTransparency": { "opacity": 1.0, "blurPx": 0 }
    }
  },
  "density": {
    "focused": { "panelPaddingPx": 24, "rowHeightPx": 48, "tableHeaderPx": 40, "controlHeightPx": 40 },
    "command": { "panelPaddingPx": 16, "rowHeightPx": 30, "tableHeaderPx": 30, "controlHeightPx": 32 }
  },
  "typography": {
    "ui": "IBM Plex Sans",
    "financialData": "IBM Plex Mono",
    "financialNumerals": ["lining-nums", "tabular-nums"],
    "minimumCriticalDataPx": 12
  },
  "grid": { "baseUnitPx": 4, "primaryRhythmPx": 8 },
  "radii": { "xs": 2, "sm": 4, "md": 6, "lg": 8 },
  "tradingSafety": {
    "humanConfirmationRequiredForIrreversibleActions": true,
    "aiMaySubmitWithoutTraderConfirmation": false,
    "silentStopModificationAllowed": false,
    "silentLiquidationAllowed": false,
    "automaticRetryOnUnknownSubmission": false,
    "revalidateRiskAndQuoteBeforeSubmit": true,
    "invalidateConfirmationWhenParametersChange": true
  },
  "requiredComponents": [
    "OrderEntryTicket",
    "LiveDepthChart",
    "MultiAxisFinancialChart",
    "DataTable",
    "StatusBadge",
    "AIConfirmationCard"
  ],
  "requiredStates": ["default", "hover", "active", "loading", "error", "disabled"],
  "responsiveTiers": {
    "compactMobileMaxPx": 767,
    "tabletMinPx": 768,
    "laptopMinPx": 1024,
    "desktopMinPx": 1280,
    "ultraWideMinPx": 1600,
    "foldableSplitPaneMinUsableWidthPx": 720
  }
}
```

---

## Appendix A — Reference implementation snippets

### CSS token bridge

```css
:root {
  color-scheme: dark;
  --ab-canvas: #101820;
  --ab-surface: #17232D;
  --ab-surface-elevated: #202F3B;
  --ab-surface-sunken: #0C141B;
  --ab-border: #667985;
  --ab-divider: #3B4A55;
  --ab-text-primary: #F1F4F5;
  --ab-text-secondary: #B9C5CC;
  --ab-text-muted: #AAB7BF;
  --ab-brand: #B8D3C9;
  --ab-action-primary-bg: #B8D3C9;
  --ab-action-primary-fg: #10231D;
  --ab-bid: #48B9A0;
  --ab-ask: #E18C82;
  --ab-profit: #48B9A0;
  --ab-loss: #E18C82;
  --ab-warning: #E8BA65;
  --ab-danger: #F08D83;
  --ab-neutral: #B9C5CC;
  --ab-focus: #D7E8E1;
  --ab-font-ui: "IBM Plex Sans", Inter, system-ui, sans-serif;
  --ab-font-data: "IBM Plex Mono", ui-monospace, monospace;
  --ab-radius-sm: 4px;
  --ab-radius-md: 6px;
  --ab-radius-lg: 8px;
  --ab-space-unit: 4px;
}

[data-theme="light"] {
  color-scheme: light;
  --ab-canvas: #F3F0E9;
  --ab-surface: #FBFAF6;
  --ab-surface-elevated: #FFFFFF;
  --ab-surface-sunken: #E8E4DA;
  --ab-border: #77766F;
  --ab-divider: #D7D2C8;
  --ab-text-primary: #1E2930;
  --ab-text-secondary: #46545B;
  --ab-text-muted: #566269;
  --ab-brand: #1F6658;
  --ab-action-primary-bg: #1F6658;
  --ab-action-primary-fg: #FFFFFF;
  --ab-bid: #08765E;
  --ab-ask: #B4473E;
  --ab-profit: #08765E;
  --ab-loss: #B4473E;
  --ab-warning: #805600;
  --ab-danger: #A82F28;
  --ab-neutral: #46545B;
  --ab-focus: #174F9B;
}

[data-density="focused"] {
  --ab-panel-padding: 24px;
  --ab-row-height: 48px;
  --ab-table-header-height: 40px;
  --ab-control-height: 40px;
}

[data-density="command"] {
  --ab-panel-padding: 16px;
  --ab-row-height: 30px;  --ab-table-header-height: 30px;
  --ab-control-height: 32px;
}

[data-glass="ultraclear"] { --ab-glass-alpha: 0.72; --ab-glass-blur: 20px; }
[data-glass="default"] { --ab-glass-alpha: 0.84; --ab-glass-blur: 16px; }
[data-glass="fully-tinted"] { --ab-glass-alpha: 0.94; --ab-glass-blur: 8px; }
[data-glass="high-contrast"],
[data-glass="reduce-transparency"] { --ab-glass-alpha: 1; --ab-glass-blur: 0px; }

.financial-value {
  font-family: var(--ab-font-data);
  font-variant-numeric: lining-nums tabular-nums;
  white-space: nowrap;
}

:focus-visible {
  outline: 2px solid var(--ab-focus);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

@media (prefers-reduced-transparency: reduce) {
  [data-glass] {
    --ab-glass-alpha: 1;
    --ab-glass-blur: 0px;
  }
}
```

### Confirmation card content schema (illustrative)

```ts
export type ActionProposal = {
  proposalId: string;
  revision: number;
  action: "PLACE_ORDER" | "MODIFY_PROTECTION" | "CLOSE_POSITION" | "CANCEL_ORDER";
  account: { label: string; maskedId: string; environment: "DEMO" | "LIVE" };
  instrument: { symbol: string; displayName: string; quoteTimestamp: string; quoteAgeMs: number };
  order: {
    side?: "BUY" | "SELL";
    orderType?: "MARKET" | "LIMIT" | "STOP";
    quantity?: string;
    price?: string;
    timeInForce?: string;
    currentStopLoss?: string;
    proposedStopLoss?: string;
    currentTakeProfit?: string;
    proposedTakeProfit?: string;
  };
  impact: {
    currentExposure: string;
    projectedExposure: string;
    estimatedMarginImpact: string;
    estimatedWorstCaseLoss?: string;
    currency: string;
    assumptions: string[];
  };
  provenance: {
    dataSources: string[];
    calculationVersion: string;
    modelVersion?: string;
    generatedAt: string;
    expiresAt: string;
  };
  validation: {
    quoteFresh: boolean;
    permissionValid: boolean;
    riskChecksPassed: boolean;
    blockers: string[];
  };
};
```

The schema is a UX contract example only. Engineering must validate it against actual application domain models and broker/API behavior. Broker-specific fields and execution semantics must be verified against the authoritative broker specification before implementation.

## Appendix B — Delivery checklist

- [ ] Brand mark and wordmark master + 16 px / 14 px optical variants
- [ ] Dark, light, high-contrast dark, high-contrast light theme tokens
- [ ] Focused and Command density tokens and component variants
- [ ] Glass preference control and reduced-transparency behavior
- [ ] Typography assets with locale coverage verified
- [ ] Icon set and accessible naming inventory
- [ ] Order ticket and AI confirmation card prototypes
- [ ] Trading workspace desktop layouts
- [ ] Portfolio analytics / risk overview
- [ ] Compact mobile and foldable split-pane compositions
- [ ] Contrast, keyboard, screen-reader, reduced-motion, zoom, and state QA
- [ ] Design-to-engineering handoff reviewed against this specification

**Design principle to preserve:** Airbase must always make the next consequential action, its exact parameters, its risk, and its system status easier to understand than the decorative interface around it.
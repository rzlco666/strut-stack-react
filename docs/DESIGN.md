# Strut Stack Design System (v5)

## 1. Brand & Typography

- **Brand Mark**: Stacked Struts (`docs/brand/strut-symbol.svg`, `packages/ui-web/src/foundation/StrutLogo.tsx`).
- **Typography**: `Instrument Serif` (display headlines), `Geist Variable` (UI/body), `Geist Mono Variable` (`tabular-nums` telemetry & IDs).

## 2. Colour & Surface Architecture

- **Obsidian Dark**: `oklch(0.118 0.016 268)` ground → `oklch(0.158 0.018 268)` elevated → `oklch(0.205 0.019 268)` secondary.
- **Warm Porcelain Light**: `oklch(0.968 0.004 85)` ground → `#FFFFFF` elevated cards.
- **Royal Indigo Accent**: `oklch(0.51 0.22 268)` light / `oklch(0.64 0.21 268)` dark.
- **Solid Architectural Overlays**: `.strut-overlay` (`100%` opaque elevated surface, `1px` `--strut-border-strong`, deep ambient shadow) for `Sheet`, `Dialog`, `AlertDialog`, `CommandPalette`, `Select`, `Combobox`, `MultiSelect`, `DropdownMenu`, `ContextMenu`, `Popover`, `HoverCard`, `Toast`, `DatePicker`, and `DateRangePicker`.

## 3. Precision Concentric Scale & Anti-Clipping

- **Radius Ladder**: `--radius-control: 8px`, `--radius-card: 12px`, `--radius-overlay: 14px`, `--radius-panel: 16px`.
- **Anti-Clipping Focus**: Inputs use `focus:border-accent focus:shadow-[0_0_0_3px_var(--strut-accent-soft)]` inside padded scroll containers (`px-6 py-5`).
- **Component Catalog**: 42+ components in `packages/ui-web/catalog.json` with live playground at `/dashboard/design-system`.

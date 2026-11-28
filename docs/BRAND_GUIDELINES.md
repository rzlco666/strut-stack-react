# Strut Stack Brand Guidelines

## 1. Brand Mark — Stacked Struts

- **Geometry**: Three 45-degree chamfered parallel struts stacked in rhythmic motion (`viewBox="0 0 256 256"`).
- **Clearspace**: Maintain at least `0.5×` the width of one strut around all sides of the symbol.
- **Minimum size**: `16px` for the symbol alone; `120px` width for horizontal lockups.
- **Assets**:
  - Master symbol: `docs/brand/strut-symbol.svg`
  - Lockups: `docs/brand/strut-lockup-horizontal.svg`, `docs/brand/strut-lockup-stacked.svg`
  - Exports & web icons: `docs/brand/exports/` (copied to `apps/web/public/`)
  - React component: `packages/ui-web/src/foundation/StrutLogo.tsx`

## 2. Colour System (Obsidian, Warm Porcelain & Royal Indigo)

- **Obsidian Dark** (`[data-theme="dark"]`): `oklch(0.118 0.016 268)` ground → `oklch(0.158 0.018 268)` elevated → `oklch(0.205 0.019 268)` secondary.
- **Warm Porcelain Light** (`[data-theme="light"]`): `oklch(0.968 0.004 85)` ground → `#FFFFFF` elevated cards.
- **Royal Indigo Accent** (`data-accent="indigo"`): `oklch(0.51 0.22 268)` light / `oklch(0.64 0.21 268)` dark (`#4F46E5` brand mono).

## 3. Typography Pairing

- **Display**: `Instrument Serif` (regular + italic) for editorial headlines on Landing and Login.
- **UI & Body**: `Geist Variable` for dense cockpit interfaces and controls.
- **Code & Telemetry**: `Geist Mono Variable` with `tabular-nums` for IDs, amounts, and CLI commands.

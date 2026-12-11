# `@strut/tokens`

Design tokens and Tailwind CSS v4 `@theme inline` stylesheet for Strut Framework — OKLCH semantic surfaces, 5 theme presets, 11 accent palettes, 4 typography pairings, concentric radii, and motion spring presets.

## Exports

- `@strut/tokens` — TypeScript constants and types (`colors`, `radii`, `springs`, `typography`). Theme preset marketing copy and export helpers live in `@strut/ui-web/showcase`.
- `@strut/tokens/tokens.css` — Tailwind v4 `@theme inline` token layer, light/dark OKLCH variables, presets, accents, glass modes, radius scales, and density scales.

## CSS Setup

Import `@strut/tokens/tokens.css` before Tailwind CSS v4:

```css
@import "@strut/tokens/tokens.css";
@import "tailwindcss";
```

Control active appearance via `<html>` data attributes:

```html
<html
  data-theme="light"
  data-preset="strut"
  data-accent="indigo"
  data-glass="subtle"
  data-radius="crisp"
  data-density="comfortable"
  data-font="geist"
>
```

## TypeScript Usage

```ts
import {
  ACCENTS,
  FONT_PAIRINGS,
  radii,
  springs,
  THEME_PRESETS,
  typography,
} from "@strut/tokens";

const transition = springs.snappy;
const cardRadius = radii.card;
```

## Key Scales & Conventions

- **Presets (`THEME_PRESETS`):** `strut`, `flexoki`, `stone`, `pastel`, `monochrome`.
- **Accents (`ACCENTS`):** `indigo`, `blue`, `emerald`, `orange`, `graphite`, `coral`, `sage`, `amber`, `lavender`, `sky`, `rose`.
- **Typography (`FONT_PAIRINGS`):** `geist`, `editorial`, `geometric`, `technical` with `meta` (12px), `body` (13px), `title` (16px), `section` (20px), and `page` (28px) scale.
- **Dark mode cascade:** `tokens.css` uses `@theme inline` so semantic utility classes (`bg-surface-elevated`, `border-border-hairline`, `text-text-primary`) dynamically cascade across `[data-theme="dark"]` and presets without hardcoded hex values.

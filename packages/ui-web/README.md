# `@strut/ui-web`

Accessible React 19 UI component library for Strut Framework built on `@base-ui/react`, `@tanstack/react-table` v8, `@gravity-ui/icons`, `motion`, and `@strut/tokens`. Ships 148 cataloged components (`catalog.json`) covering primitives, overlays, data tables, AI UI blocks, and motion helpers.

## Exports

- `@strut/ui-web` — Production barrel (primitives, forms, navigation, feedback, charts, enterprise layout; not design-system-only blocks).
- `@strut/ui-web/showcase` — AI, editorial, SaaS collab, surface frames, telemetry, and design-system-only pro blocks (specimens, `CodeBlock`, `OpticalLens`, etc.; not on the root barrel).
- `@strut/ui-web/showcase/demos` — Lazy design-system workbench (`WorkbenchMidBundle`); reference apps import this instead of vendoring demo TSX.
- `@strut/ui-web/command-palette` — Code-split `CommandPalette` subpath export (not re-exported from the root barrel).
- `@strut/ui-web/data-table` — Code-split data table kit (`DataTable`, pagination, facets, CSV export; not on the root barrel).
- `@strut/ui-web/theme-customizer` — Code-split `ThemeCustomizerPanel` subpath export (not re-exported from the root barrel).
- `@strut/ui-web/catalog.json` — Machine-readable component catalog consumed by `@strut/mcp-server`.

## Peer Dependencies

Install matching single-instance peers in your app: `react` (`^19.0.0`), `react-dom` (`^19.0.0`), and `motion` (`^14.14.0`).

## Required Tailwind CSS v4 Configuration

Add `@source` in your app stylesheet so Tailwind v4 scans compiled classes inside `@strut/ui-web/dist` and does not purge them in production builds:

```css
@import "@strut/tokens/tokens.css";
@import "tailwindcss";
@source "../node_modules/@strut/ui-web/dist";
```

## Usage

```tsx
import { Button, Dialog, StrutLogo } from "@strut/ui-web";
import { DataTable } from "@strut/ui-web/data-table";
import { CommandPalette } from "@strut/ui-web/command-palette";

export function BrandHeader() {
  return (
    <header className="flex items-center gap-2 text-text-primary">
      <StrutLogo size={24} brandName="Acme Portal" />
      <span className="font-medium">Acme Portal</span>
    </header>
  );
}
```

## Conventions

- **Configurable branding:** Pass `brandName` to `StrutLogo` (`aria-label`) instead of hardcoding framework branding.
- **Nested dialogs:** Always pass `nested` on a `<Dialog>` opened inside another `<Dialog>` so a dimming backdrop renders above the parent modal.
- **i18n-friendly primitives:** Components accept optional `labels` props so consumer apps supply localized EN/ID copy.
- **Strict tokens & motion:** Zero hardcoded hex values; uses `@strut/tokens` semantic classes and `LazyMotion` (`m.*` only) respecting `reducedMotion="user"`.

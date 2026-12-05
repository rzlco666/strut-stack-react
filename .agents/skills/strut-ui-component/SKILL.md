---

name: strut-ui-component
description: "Build, modify, or override Strut UI components across @strut/ui-web, @strut/admin-ui, apps/web, or consumer web apps using strut-mcp discovery, Strut semantic tokens, and admin page overrides or eject."
---

# Strut UI Component Workflow

## Step 1 — Discover existing primitives via `strut-mcp`

Before writing new UI code, query `strut-mcp` to reuse existing primitives and tokens:

- `search_ui({ query, category })` — inspect `@strut/ui-web/catalog.json` (`foundation`, `primitive`, `motion`, `data-table`).
- `get_ui_code({ componentName })` — inspect exact props, usage, and rules.
- `get_tokens({ includeValues })` — inspect semantic surface, border, text, accent, radius, and spring tokens.
- `get_page_recipes({ recipe })` — inspect structural recipes (`landing`, `dashboard-shell`, `data-table-page`).

## Step 2 — Apply Strut UI invariants

- Style exclusively with `@strut/tokens` semantic classes (`border-border-hairline`, `bg-surface-elevated`, `bg-surface-secondary`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-destructive`, `shadow-[var(--strut-shadow-card)]`).
- Keep zero hardcoded hex tokens (`#RRGGBB`, `#RGB`, or hex-like strings such as `#041`) in `packages/ui-web/src` and `apps/web/src`.
- Use `@strut/ui-web` primitives and `@gravity-ui/icons` (every `DropdownMenu`/`ContextMenu` item includes an icon and `separatorBefore` before destructive/secondary sections).
- Pass `nested` on any `<Dialog>` opened inside another `<Dialog>`.
- Use CSS transitions for routine state changes and `LazyMotion` strict (`m.*`) for springs; respect `reducedMotion="user"`.
- Write all UI copy in Sentence case; accept `labels?` props in `@strut/ui-web` and use `useT()` in `apps/web`.
- Keep JSX Biome v2 compliant: name custom role props `memberRole`/`userRole` (keep `role` for valid ARIA), use stable IDs as React `key`, and avoid `role="group"` on `<div>`.

## Branch A — Add a new `@strut/ui-web` component (monorepo)

1. Implement the component in `packages/ui-web/src/` using `@base-ui/react` for accessible overlays/inputs.
2. Complete all 5 items of the expansion contract:
   - Export the component and prop types from `packages/ui-web/src/index.ts`.
   - Register the component entry in `packages/ui-web/catalog.json`.
   - Assert its presence in `packages/ui-web/src/__tests__/catalog.test.ts`.
   - Add its live showcase and update component counts in `apps/web/src/pages/DesignSystemPage.tsx` and `apps/web/src/components/design-system/DesignSystemSidebar.tsx`.
3. Verify:

   ```bash
   bun run check:hex
   bun test packages/ui-web
   bun run lint
   bun run typecheck
   bun run build
   ```

## Branch B — Customize an `@strut/admin-ui` page (consumer app)

Allowed `AdminPageKey` values: `overview`, `users`, `groups`, `rbac`, `workspaces`, `audit`, `notifications`, `settings`, `profile`, `approvals`, `webhooks`, `analytics`.

- **Registry override (preferred for light changes)**: wrap custom content in `AdminPageFrame`, register the component in `src/web/admin-overrides.ts`, and pass `adminOverrides` to `createAdminPageRegistry(DEFAULT_ADMIN_PAGES, adminOverrides)`.
- **Full page eject**:

  ```bash
  bunx strut eject page <pageKey> --dry-run
  bunx strut eject page <pageKey>
  ```

  This scaffolds `src/web/pages/Ejected<Key>Page.tsx` and wires `// @strut:client:override-imports` and `// @strut:client:admin-overrides` in `src/web/admin-overrides.ts`.
- Verify with `bun run typecheck`, `bun test`, and `bun run build`.

## Completion criteria

- `strut-mcp` discovery ran before introducing any new UI component.
- Zero hex violations (`bun run check:hex` = 0) and zero shadcn non-token utility classes.
- Branch A: all 5 expansion-contract files updated; `check:hex`, `bun test packages/ui-web`, `lint`, `typecheck`, and `build` pass with 0 warnings.
- Branch B: override/eject renders inside `StrutAdminShell`; `typecheck`, `test`, and `build` pass.

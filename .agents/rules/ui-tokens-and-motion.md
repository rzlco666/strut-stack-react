---

name: ui-tokens-and-motion
description: "Enforces @strut/tokens semantic classes, strut-mcp UI discovery, @strut/ui-web catalog sync, LazyMotion, React 19 patterns, and EN/ID i18n parity when building or editing web UI."
---

# UI Tokens, Motion, React 19 & i18n

## `@strut/tokens` & Zero Hardcoded Hex

- **Positive token utilities**: Style UI exclusively with semantic `@strut/tokens` classes: `bg-surface-elevated`, `bg-surface-secondary`, `border-border-hairline`, `text-text-primary`, `text-text-secondary`, `text-text-muted`, `text-destructive`, and `shadow-[var(--strut-shadow-card)]`.
- **No shadcn non-token classes**: Replace non-token utilities (`bg-background`, `bg-surface-subtle`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `text-danger`, or bare `border`) with the `@strut/tokens` equivalents above.
- **Zero hardcoded hex**: Keep `packages/ui-web/src` and `apps/web/src` at `0` hex literals (`bun run check:hex` = 0), including comments, demo strings, and SVG IDs.
- **CSS token cascade**: Keep `@theme inline` in `packages/tokens/src/tokens.css` so dark-mode custom properties cascade cleanly, and gate `scrollbar-width: thin` inside `@supports not selector(::-webkit-scrollbar)`.

## `strut-mcp`, `@strut/ui-web` & `@strut/admin-ui`

- **MCP-first discovery**: Query `strut-mcp` (`search_ui`, `get_ui_code`, `get_tokens`, `get_page_recipes`) before creating new UI primitives or page layouts.
- **`@strut/ui-web` expansion contract**: When adding a component to `packages/ui-web`:
  1. Export the component and its prop types from `packages/ui-web/src/index.ts`.
  2. Register it in `packages/ui-web/catalog.json` and assert it in `packages/ui-web/src/__tests__/catalog.test.ts`.
  3. Synchronize component counts in `apps/web/src/pages/DesignSystemPage.tsx` and `apps/web/src/components/design-system/DesignSystemSidebar.tsx`.
- **Overridable admin shell**: Compose or replace admin pages via `createAdminPageRegistry` and mount them in `<StrutAdminShell>` (`packages/admin-ui/src/index.ts`).

## Overlays, Menus & Motion

- **Nested dialogs**: Pass `nested` on any `<Dialog>` opened inside another `<Dialog>` so a dimming backdrop layers above the parent modal.
- **Menu icons & dividers**: Provide an `@gravity-ui/icons` icon on every `DropdownMenu` / `ContextMenu` item and set `separatorBefore` before destructive or secondary sections.
- **Native replacements**: Use `@strut/ui-web` primitives (`Dialog`, `Select` / `Combobox`, `Spinner` / `DotMatrixLoader`) instead of native `confirm()`, `<select>`, or browser spinners.
- **80/20 Motion budget**: Use CSS transitions for 80% of micro-interactions and `LazyMotion` strict (`m.*` only, lazy `motion-features`) for the remaining 20% spring/layout motion, always honoring `reducedMotion="user"`.

## React 19, Bundle Hygiene & i18n

- **React Query hygiene**: Forward `AbortSignal` (`({ signal })`) in query functions, debounce search inputs with `useDebouncedValue`, and gate dialog/inspector queries with `enabled`.
- **State & form patterns**: Wrap `useActionState` actions in explicit `try/catch`, read Zustand stores via granular selectors (`useStore(store, (s) => s.x)`), and use `hydratedRef` or `key={id}` instead of form-overwriting `useEffect`s.
- **DOM & XSS safety**: Keep `ThemeSwitcher` and `AccentPicker` pure (DOM updates belong in `PreferencesProvider`), keep `<ToastProvider>` hoisted in `rootRoute`, and avoid DOM/eval XSS sinks (`check:security` enforces `no-dom-xss-sink`).
- **Bundle & URL state**: Import React hooks strictly from `@strut/core/hooks` (client-only), lazy-load routes via `lazyRouteComponent`, import heavy primitives from `@strut/ui-web/command-palette` and `@strut/ui-web/data-table`, cache `Intl.*` formatters at module scope, and sync `DataTable` search/sort/pagination/facets to TanStack Router URL state.
- **EN/ID i18n & Sentence case**: Keep 100% key parity across `packages/core/src/i18n/en.ts` and `id.ts` (use `useT()` in `apps/web`, `labels?` in `ui-web`), write all UI copy in **Sentence case**, and delete `apps/web/node_modules/.vite` then restart `bun run dev` after editing `en.ts` or `id.ts`.

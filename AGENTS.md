# AGENTS.md — Strut Stack AI Contract

## 1. Monorepo Layout & JIT DAG

- `apps/web` (`@strut/web`): Vite + React 19 + TanStack Router (`lazyRouteComponent`), 12 routes, EN/ID i18n.
- `packages/tokens` (`@strut/tokens`): TS tokens + Tailwind v4 `tokens.css` (5 accents, concentric radii, springs).
- `packages/core` (`@strut/core`): Zod v4 schemas, RBAC helpers, typed EN/ID i18n, `Result<T, E>`, branded IDs, mobile-safe Zustand store; React Query hooks strictly on `@strut/core/hooks` (never imported in `@strut/api` or `@strut/db`).
- `packages/db` (`@strut/db`): Drizzle PG schema + seed.
- `packages/api` (`@strut/api`): Hono + Clean Architecture (`domain/`, `application/`, `infrastructure/`, `presentation/`), Memory & Drizzle PG repos, Better Auth, `@strut/api/rpc`.
- `packages/ui-web` (`@strut/ui-web`): 32 primitives, 5 motion blocks, DataTable v8, `catalog.json`.
- `packages/mcp-server` (`@strut/mcp-server` / `strut-mcp`): Private local stdio MCP server.
- `scripts/gen-crud.ts` + `scripts/gen-crud/*.ts`: Full-stack vertical-slice CRUD generator.
- **DAG**: `tokens -> core -> db -> api -> web` (`ui-web` depends only on `tokens`). Never import upward.

## 2. Hard Rules

- **File Hygiene**: Target `< 150` lines per file, LF line endings, Biome v2 (`0` error, `0` warning), ZERO `TODO`/stub.
- **Zero Hardcoded Hex**: NEVER write `#RRGGBB` (or `#...` hex-like tokens in comments, demo strings like `#041`, or SVG IDs) in `packages/ui-web/src` or `apps/web/src` (`bun run check:hex` must be 0).
- **Biome v2 JSX & A11y**: Never name custom component props `role` (use `memberRole`/`userRole` to satisfy `useValidAriaRole`), never use array index as React `key`, and never put `role="group"` on `<div>`.
- **`@strut/ui-web` Expansion Contract**: Export every new component + prop types in `packages/ui-web/src/index.ts`, register it in `packages/ui-web/catalog.json`, assert it in `packages/ui-web/src/__tests__/catalog.test.ts`, and keep `DesignSystemPage.tsx` + `DesignSystemSidebar.tsx` component counts in sync.
- **UI Discovery**: Before creating new UI, call `search_ui` and `get_ui_code` via `strut-mcp`.
- **CRUD Modules**: Always use `bun run gen:crud` (wires all 8 `@strut:gen:*` markers). Never hand-wire partial slices.
- **Motion**: 80% CSS transitions / 20% `LazyMotion` strict (`m.*` only, never `motion.*`). Respect `reducedMotion="user"`.
- **Data Tables**: Sync search/sort/pagination/facets to URL via TanStack Router; use `@strut/ui-web` `DataTable`.
- **i18n**: Maintain 100% key parity between `packages/core/src/i18n/en.ts` and `id.ts`. Every dispatched notification `titleKey` must exist in both dictionaries; never cast runtime strings with `as TranslationKey` (guard with `isTranslationKey()` and keep `t()` fallback-safe `dict[key] ?? en[key] ?? key`). Use `useT()` in web and `labels?` in `ui-web`. Sentence case for all UI copy.
- **RBAC**: Guard every API route with `requirePermission("<res>:<act>")`. Preserve anti-self-lockout & `LAST_SUPER_ADMIN_PROTECTED`.
- **MCP Stdio**: ZERO `console.log()` in `packages/mcp-server/src/**` (diagnostics to `console.error()` only).
- **Tokens & Scrollbar**: Use `@theme inline` in `packages/tokens/src/tokens.css` so dark-mode variables cascade; gate `scrollbar-width: thin` in `@supports not selector(::-webkit-scrollbar)`.
- **Menu & Overlay Hygiene**: Never use native `confirm`/select/spinners; every `DropdownMenu`/`ContextMenu` item requires an `@gravity-ui/icons` icon and `separatorBefore` before destructive/secondary sections.
- **Vite Cache on `@strut/core` i18n Edits**: After editing `packages/core/src/i18n/{en,id}.ts`, clear `apps/web/node_modules/.vite` and restart `bun run dev` before browser checks.
- **Error Handling (`Result<T, E>`)**: Return `Result<T, DomainError>` (`ok`/`err` from `@strut/core`) in services/repos, wrap Drizzle PG calls with `dbTry()`, and map HTTP via `respondResult()` (narrow `200 | 201` + `ErrorStatusCode`). Reserve `throw` strictly for 3 adapter boundaries: Better Auth hooks (`APIError`), `app.onError` unexpected panics (generic 500, no internals), and React Query `queryFn`/`mutationFn` (`unwrapResult()`).
- **Rust-Level Type Safety**: ZERO `any`, ZERO `!`, ZERO unsafe `as` casts. Use Drizzle `.$type<...>()` for column enums, `isTranslationKey()` for i18n keys, Zod `.safeParse()` / `"prop" in obj` for narrowing, `never` exhaustiveness checks on switches, and branded IDs in `packages/core/src/ids.ts`. Keep `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, and `noImplicitReturns` at 0 errors.
- **API Clean Architecture & PG Parity**: Every API module must keep 4 layers (`domain/*.port.ts`, `application/*.service.ts`, `infrastructure/*.{memory,drizzle}.ts`, `presentation/*.routes.ts`) with ZERO `MemoryStore` references in Postgres paths. Wrap multi-write PG mutations (`DELETE + INSERT`, sequence codes) in `db.transaction()` with `new Set()` deduplication; use `escapeLike()`, explicit `LIMIT` + `.orderBy()`, `Promise.all` for independent **pool** queries only (NEVER run `Promise.all` on a single `tx` inside `db.transaction()`/`withTenantDb()`/`withSystemDb()`—always `await` sequentially on `tx`), `validate()` at route edges, chained Hono routes for `AppType`, and `Cache-Control: no-store` on private routes.
- **Security Invariants**: Preserve `secureHeaders()`, `bodyLimit()`, strict CSRF origin guard, `*:manage` privilege ceiling (`checkCanGrantPermissions`/`checkCanAssignRoles`), maker-checker on approvals, masked webhook secrets on `GET`/`PATCH`, session revocation on password change/reset, and fail-fast `parseEnv()`.
- **Multi-Tenancy & PostgreSQL RLS**: Enforce Defense-in-Depth across all 11 tenant-scoped modules + `gen:crud` (`profile` stays user-global): compile-time `workspaceId` on repo ports, app-layer `WHERE workspace_id = ?`, PostgreSQL Native RLS (`.enableRLS()` + `pgPolicy` using `sql.raw` column names—never `pgTable.withRLS` or column interpolation in `sql`—plus `FORCE ROW LEVEL SECURITY` via `db:rls`), `withTenantDb()` (`SET LOCAL app.tenant_id`) / `withSystemDb()` for bootstrap/auth only, and `MemoryStore` parity. Bind active tenant to `session.activeWorkspaceId` via `POST /api/workspaces/switch`, guard `X-Workspace-Id` (`409 TENANT_MISMATCH`, keep `X-Workspace-Id` in CORS `allowHeaders`, never re-add `"all"` mode), and preserve tenant quotas (`409 QUOTA_EXCEEDED`), suspended lock (`403 WORKSPACE_SUSPENDED`), and per-tenant RBAC/anti-lockout.
- **React 19 & Memory/GC**: Propagate `AbortSignal` (`({ signal })`) in all React Query hooks; debounce search filters (`useDebouncedValue`); gate dialog/inspector queries with `enabled`. Use `useActionState` with explicit `try/catch`, `<Context value>`/`use()`, `matchMedia` single-branch mounting (no portaled double-mount), `useRef` timer/listener cleanup, granular Zustand selectors (`useStore(store, (s) => s.x)`), and `hydratedRef`/`key={id}` instead of form-overwrite `useEffect`s. Keep `ThemeSwitcher`/`AccentPicker` pure (DOM sync owned by `PreferencesProvider`) and keep `<ToastProvider>` hoisted in `rootRoute`.
- **Anti-Bloat & Bundle Hygiene**: Cache `Intl.NumberFormat`/`Intl.DateTimeFormat` at module scope; use native `Date` + `Intl` (`date-utils.ts`) instead of `date-fns`. Import React hooks from `@strut/core/hooks` (never pull React/React Query into server packages), use `@strut/ui-web` subpath exports (`./command-palette`, `./data-table`), `lazyRouteComponent` for all routes, and lazy `motion-features`.

- **Security Anti-Regression**: Explicitly whitelist columns in Drizzle `.set()` (never `.set({ ...input })`, omit `workspaceId` from `Update*Schema`), enforce `checkCanAssignRoles` in `GroupsService` (`setMembers`, `setRoles`, `remove`), validate webhook URLs/IPs with `isSafeWebhookUrl` + IP-pinned `postSafeWebhook` (`safe-https.ts`), and enforce `realpathSync` + `.max()` input bounds + output sanitization in `packages/mcp-server`.

## 3. Verification Gates (All Must Pass After Final Edit)

`bun run lint` | `bun run typecheck` | `bun run check:hex` | `bun run check:security` | `bun test` | `bun run build` | `bun run mcp:test` (or `bun run check:all`)

When modifying `packages/db` or Drizzle repos, also verify live Postgres:
`bun run db:push` + `bun run --filter @strut/db db:rls` + `bun run db:seed` + `RUN_PG_TESTS=1 bun --env-file=.env test packages/api/src/__tests__/api-postgres.test.ts`

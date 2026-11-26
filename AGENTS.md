# AGENTS.md — Strut Stack AI Contract

## 1. Monorepo Layout & JIT DAG

- `apps/web` (`@strut/web`): Vite + React 19 + TanStack Router (`lazyRouteComponent`), 12 routes, EN/ID i18n.
- `packages/tokens` (`@strut/tokens`): TS tokens + Tailwind v4 `tokens.css` (5 accents, concentric radii, springs).
- `packages/core` (`@strut/core`): Zod v4 schemas, RBAC helpers, typed EN/ID i18n, hooks, mobile-safe Zustand store.
- `packages/db` (`@strut/db`): Drizzle PG schema + seed.
- `packages/api` (`@strut/api`): Hono + Clean Architecture (`domain/`, `application/`, `infrastructure/`, `presentation/`), Memory & Drizzle PG repos, Better Auth, `@strut/api/rpc`.
- `packages/ui-web` (`@strut/ui-web`): 17 primitives, 5 motion blocks, DataTable v8, `catalog.json`.
- `packages/mcp-server` (`@strut/mcp-server` / `strut-mcp`): Private local stdio MCP server.
- `scripts/gen-crud.ts` + `scripts/gen-crud/*.ts`: Full-stack vertical-slice CRUD generator.
- **DAG**: `tokens -> core -> db -> api -> web` (`ui-web` depends only on `tokens`). Never import upward.

## 2. Hard Rules

- **File Hygiene**: Target `< 150` lines per file, LF line endings, Biome v2 (`0` error, `0` warning), ZERO `TODO`/stub.
- **Zero Hardcoded Hex**: NEVER write `#RRGGBB` in `packages/ui-web/src` or `apps/web/src` (`bun run check:hex` must be 0).
- **UI Discovery**: Before creating new UI, call `search_ui` and `get_ui_code` via `strut-mcp`.
- **CRUD Modules**: Always use `bun run gen:crud` (wires all 8 `@strut:gen:*` markers). Never hand-wire partial slices.
- **Motion**: 80% CSS transitions / 20% `LazyMotion` strict (`m.*` only, never `motion.*`). Respect `reducedMotion="user"`.
- **Data Tables**: Sync search/sort/pagination/facets to URL via TanStack Router; use `@strut/ui-web` `DataTable`.
- **i18n**: Maintain 100% key parity between `packages/core/src/i18n/en.ts` and `id.ts`. Use `useT()` in web and `labels?` in `ui-web`. Sentence case for all UI copy.
- **RBAC**: Guard every API route with `requirePermission("<res>:<act>")`. Preserve anti-self-lockout & `LAST_SUPER_ADMIN_PROTECTED`.
- **MCP Stdio**: ZERO `console.log()` in `packages/mcp-server/src/**` (diagnostics to `console.error()` only).

## 3. Verification Gates (All Must Pass After Final Edit)

`bun run lint` | `bun run typecheck` | `bun run check:hex` | `bun test` | `bun run build` | `bun run mcp:test`

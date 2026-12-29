# AGENTS.md — Strut Framework

> Self-contained engineering contract for AI coding agents across any model or editor.

## 1. Architecture & Package DAG (`v0.2.0`)

Strut is a versioned, Laravel-style full-stack TypeScript agency framework (Bun `1.4.5`, Vite, React 19, TanStack Router/Query/Table, Hono Clean Architecture, Drizzle PostgreSQL, Better Auth, Tailwind CSS v4).

- **8 publishable `@strut/*` packages (`packages/*`):**
  - `@strut/tokens` — OKLCH CSS variables (`tokens.css`), 5 presets, 11 accents, radii, springs, typography.
  - `@strut/ui-web` — 148 cataloged components (`catalog.json`), Base UI primitives, DataTable v8, motion blocks.
  - `@strut/core` — Zod v4 schemas, `Result<T, E>`, `ERROR_CODES`, branded IDs, RBAC helpers, extensible EN/ID `createI18n()`, Zustand store; React Query hooks live strictly on `@strut/core/hooks`.
  - `@strut/db` — Drizzle PG schema (core + battery tables), `withTenantDb`/`withSystemDb`, `CORE_TENANT_TABLES`, `runMigrations`, `applyRlsPolicies`.
  - `@strut/api` — Hono kernel (`createStrutApp`, `StrutModule`), 4-layer Clean Architecture modules (`@strut/api/modules`), 7 PG-default production batteries (`@strut/api/batteries`), typed RPC (`@strut/api/rpc`).
  - `@strut/admin-ui` — Mountable, overridable `<StrutAdminShell>`, `createAdminPageRegistry`, `composeAdminNav`.
  - `@strut/cli` — Consumer CLI (`create-strut`, `strut gen:crud`, `strut db:rls`, `strut eject`, `strut upgrade`).
  - `@strut/mcp-server` — Standalone stdio MCP server (`strut-mcp`) serving tokens, UI catalog, and recipes.
- **Apps & starter:** `apps/web` (`@strut/web`, private reference app) and `templates/client-app` (thin upgradable consumer skeleton).
- **Consumer upgrade path (external repos):** scaffold with `bunx create-strut <dir>` (thin `templates/client-app` layout); roll forward packages with `bun update @strut/*`, then always `bun run db:generate` → `db:migrate` → `db:rls` when `@strut/db` changes; for breaking releases use `bunx strut upgrade` (`--dry-run` first). Longer walkthrough: README § “Creating & Upgrading External Client Apps”; skill `.agents/skills/strut-client-app/SKILL.md`.
- **Strict DAG (import downward only):** `tokens -> core -> db -> api -> web`; `tokens -> ui-web -> admin-ui` (`core -> admin-ui`); `cli` and `mcp-server` stay standalone. Never import `@strut/core/hooks` in `@strut/api` or `@strut/db`.

## 2. Native Setup & Verification Commands

- **Install / Dev:** `bun install` | `bun run dev` (Web `:5173`, API `:3001`; API embeds PGlite when `DATABASE_URL` is unset)
- **Build packages:** `bun run build:packages` (emits `dist/` + `.d.ts` for all `@strut/*` packages)
- **Full verification gate (all must pass with 0 errors and 0 warnings):** `bun run check:all`
  - Runs: `bun run lint` | `bun run typecheck` | `bun run check:hex` | `bun run check:security` | `bun test` | `bun run mcp:test` | `bun run build`
- **CRUD generator (monorepo):** `bun run gen:crud --name <slug> --fields "<field:type,...>"` (wires all 9 `@strut:gen:*` markers including `rls.ts`; `--dry-run` / `--remove`)
- **Database & migrations:** `bun run db:push` | `bun run db:seed` | `bun run --filter @strut/db db:generate` | `bun run --filter @strut/db db:migrate` | `bun run --filter @strut/db db:rls`
- **Live PostgreSQL verification (required after `packages/db` or Drizzle repo edits):**
  `bun run db:push && bun run --filter @strut/db db:rls && bun run db:seed && RUN_PG_TESTS=1 bun --env-file=.env test packages/api/src/__tests__/api-postgres.test.ts`

## 3. Core Invariants (Never Break)

### TypeScript, Error Handling & File Hygiene

- Target `< 150` lines per file, LF line endings, Biome v2 `0` errors and `0` warnings, zero `TODO`/stubs.
- Zero `any`, zero `!`, zero unsafe `as` casts. Keep `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, and `noImplicitReturns` clean. Narrow with Zod `.safeParse()`, `"prop" in obj`, Drizzle `.$type<...>()`, `isTranslationKey()`, branded IDs (`packages/core/src/ids.ts`), and `never` exhaustiveness checks.
- Return `Result<T, DomainError>` (`ok`/`err`) from services and repos; wrap Drizzle calls with `dbTry()`; map HTTP via `respondResult()`. Reserve `throw` strictly for 3 adapter boundaries: Better Auth hooks (`APIError`), `app.onError` panics (generic 500), and React Query `queryFn`/`mutationFn` (`unwrapResult()`).
- Biome v2 JSX/a11y: name custom role props `memberRole`/`userRole` (never `role`), use stable IDs as React `key` (never array index), avoid `role="group"` on `<div>`, and strip ANSI/control chars with a `charCodeAt` loop.

### API Clean Architecture, Multi-Tenancy & Security

- Keep 4 layers per API module (`domain/*.port.ts`, `application/*.service.ts`, `infrastructure/*.drizzle.ts`, `presentation/*.routes.ts`) with Drizzle/Postgres adapters only.
- Compose apps via `createStrutApp` + `StrutModule` and configure batteries behind Clean Architecture ports (PGlite or PostgreSQL default; Redis optional).
- Enforce 3-layer multi-tenant Defense-in-Depth across tenant tables (`profile` stays user-global): `workspaceId` on repo ports, `WHERE workspace_id = ?`, and PG Native RLS (`.enableRLS()` + `pgPolicy` using `sql.raw` column names + `FORCE ROW LEVEL SECURITY` via `db:rls`).
- Execute tenant queries inside `withTenantDb()` (`SET LOCAL app.tenant_id`) and **always `await` sequentially on `tx`** (reserve `Promise.all` for independent pool queries only). Restrict `withSystemDb()` to bootstrap, auth/session resolution, and seeding.
- Bind active tenant to `session.activeWorkspaceId` via `POST /api/workspaces/switch`; enforce `X-Workspace-Id` guard (`409 TENANT_MISMATCH`), tenant quotas (`409 QUOTA_EXCEEDED`), and suspended lock (`403 WORKSPACE_SUSPENDED`).
- Guard every API route with `requirePermission("<res>:<act>")` and `validate()`. Preserve `*:manage` privilege ceiling (`checkCanGrantPermissions`/`checkCanAssignRoles` across RBAC, Users, and Groups), anti-self-lockout, `LAST_SUPER_ADMIN_PROTECTED`, maker-checker approvals, explicit Drizzle `.set()` column whitelists (omit `workspaceId` from update schemas), `escapeLike()`, `LIMIT` + `.orderBy()`, `Cache-Control: no-store`, `secureHeaders()`, `bodyLimit()`, strict CSRF origin guard, masked webhook secrets, SSRF IP-pinned `postSafeWebhook`/`isSafeWebhookUrl`, session revocation on password change, and fail-fast `parseEnv()`.

### UI, Tokens, Motion, i18n & React 19

- Call `search_ui` and `get_ui_code` via `strut-mcp` before building new UI. Follow the `@strut/ui-web` expansion contract: export component + prop types in `packages/ui-web/src/index.ts`, register in `catalog.json`, assert in `catalog.test.ts`, and sync `DesignSystemPage.tsx` + `DesignSystemSidebar.tsx` counts.
- Zero hardcoded hex (`bun run check:hex` = 0 in `packages/ui-web/src` and `apps/web/src`). Use `@strut/tokens` classes only (`bg-surface-elevated`, `border-border-hairline`, `text-text-primary`, etc.) — never shadcn non-token classes. Use `@theme inline` in `tokens.css` and gate `scrollbar-width: thin` in `@supports not selector(::-webkit-scrollbar)`.
- Write Sentence case for all UI copy. Pass `nested` on inner `<Dialog>`; put `@gravity-ui/icons` + `separatorBefore` on `DropdownMenu`/`ContextMenu` items; replace native `confirm`/select/spinners with `@strut/ui-web` primitives.
- Select accessibility (ADR-007): `SelectProps` (`packages/ui-web/src/primitives/Select.tsx`) enforces a discriminated union requiring **exactly one** of `label`, `aria-labelledby`, or `aria-label` (type-tested in `packages/ui-web/src/__tests__/select.test-d.tsx`). On mount/change, `assertSelectAccessibleName` throws in `NODE_ENV=test`, logs `console.error` in `development`, and is a no-op in `production` for empty/whitespace names or dangling `aria-labelledby` targets. `packages/admin-ui/src/__tests__/select-a11y.test.ts` is a literal-only guard flagging empty/whitespace `aria-label`/`aria-labelledby` literals and `@ts-ignore`/`@ts-expect-error`/`as any`/`as unknown as` inside `<Select>` or `SelectProps` values across `apps/*`, `packages/*`, `scripts/*`, and `templates/*`. `tests/e2e/a11y.play.ts` dynamically discovers routes from `apps/web/src/router.tsx` and checks `button-name`, `aria-input-field-name`, `label`, and `label-content-name-mismatch` in Light and Dark (plus open combobox popup checks).
- Motion: 80% CSS transitions / 20% `LazyMotion` strict (`m.*` only, `reducedMotion="user"`).
- i18n: maintain 100% EN/ID key parity in `packages/core/src/i18n/{en,id}.ts`, guard runtime keys with `isTranslationKey()`, use `useT()` in web and `labels?` in `ui-web`. Clear `apps/web/node_modules/.vite` and restart `bun run dev` after editing `@strut/core` i18n files.
- React 19 & bundle hygiene: propagate `AbortSignal` in React Query hooks, debounce search filters (`useDebouncedValue`), gate modal queries with `enabled`, wrap `useActionState` in `try/catch`, use `<Context value>`/`use()`, `matchMedia` single-branch mounting, `useRef` cleanup, granular Zustand selectors, `hydratedRef`/`key={id}`, pure `ThemeSwitcher`/`AccentPicker`, hoisted `<ToastProvider>`, module-scope `Intl.*` formatters (`date-utils.ts`), subpath exports (`./showcase`, `./showcase/demos`, `./command-palette`, `./data-table`, `./theme-customizer`), `lazyRouteComponent`, Dialog-gated sign-out, and production-only CSP (`apply: "build"` + `/theme-init.js`).

### MCP Server & Consumer Upgrade Model

- Zero `console.log()` in `packages/mcp-server/src/**` (write diagnostics to `console.error()` only); enforce `realpathSync`, `.max()` bounds, and output sanitization.
- Keep `templates/client-app` thin and upgradable via `bun update @strut/*` -> `db:generate` -> `db:migrate` -> `db:rls`. Consumer apps compose `@strut/db/schema` + `CORE_TENANT_TABLES`, include `@source "../node_modules/@strut/ui-web/dist";` in CSS, align `peerDependencies`, and publish packages exclusively via `bun publish`.

## 4. Context Pointers (Load On Demand)

### Rules (`.agents/rules/`)

- **TypeScript, `Result<T,E>`, or Biome v2 fixes:** read `.agents/rules/typescript-and-biome.md`
- **API modules, Drizzle queries, PG RLS, RBAC, or SSRF/CSRF:** read `.agents/rules/api-security-and-rls.md`
- **Tokens, `@strut/ui-web` primitives, `@strut/admin-ui` overrides, motion, or React 19:** read `.agents/rules/ui-tokens-and-motion.md`
- **Package builds, `peerDependencies`, GitHub Packages, Tailwind `@source`, or schema upgrades:** read `.agents/rules/packaging-and-upgrades.md`
- **`@strut/mcp-server` changes, stdio safety, or test / verification standards:** read `.agents/rules/mcp-and-testing.md`

### Skills (`.agents/skills/`)

- **Adding or removing a full-stack CRUD slice (monorepo or consumer app):** follow `.agents/skills/strut-crud-module/SKILL.md`
- **Configuring any of the 7 production batteries (observability, mailer, storage, queue, rate-limit/cache, OAuth/MFA/invites, CI/E2E):** follow `.agents/skills/strut-batteries/SKILL.md`
- **Discovering UI via `strut-mcp`, adding `@strut/ui-web` components, or ejecting `@strut/admin-ui` pages:** follow `.agents/skills/strut-ui-component/SKILL.md`
- **Scaffolding or upgrading an external client app (`create-strut`, `bun update @strut/*`, `strut upgrade`, `strut eject`):** follow `.agents/skills/strut-client-app/SKILL.md`
- **Cutting releases with Changesets, `bun pm pack` leak checks, and GitHub Packages:** follow `.agents/skills/strut-release/SKILL.md`
- **Running full verification and live PostgreSQL RLS security audits:** follow `.agents/skills/strut-verify-security/SKILL.md`

## 5. Working Agreements

- Make the smallest complete change that updates every affected caller, test, and fixture.
- Verify with actual tool output (`bun run check:all`, plus live PG tests for DB/Drizzle edits) before claiming completion. Never weaken assertions, skip tests, or silence linters to get a fake green.
- Stop after **2 consecutive identical failures** and report root cause, attempts, and concrete options. Confirm before destructive DB migrations, bulk deletes, production changes, or force pushes.

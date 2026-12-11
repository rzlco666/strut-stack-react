# AGENTS.md — {{APP_NAME}}

> Self-contained engineering guide for AI coding agents working in `{{PROJECT_SLUG}}`. Works across any model or editor.

## 1. Project Overview & Architecture

- **Framework:** Built on **Strut Framework** (`@strut/api`, `@strut/core`, `@strut/db`, `@strut/tokens`, `@strut/ui-web`, `@strut/admin-ui`, `@strut/cli`) installed in `node_modules/@strut/*`.
- **Stack:** Bun, TypeScript 5.8 (strict), Hono 4, Drizzle ORM + PostgreSQL (with RLS), React 19, Vite 6, Tailwind CSS v4, Zod v4, Playwright.
- **Data Flow:** `src/web/App.tsx` renders `StrutAdminShell` + custom routes/admin overrides -> calls `src/api/app.ts` (`createStrutApp` Hono modules) -> persists via `src/db/schema.ts` (Drizzle PG with tenant RLS).

## 2. Repository Map

- `strut.config.ts`: App metadata (`appName`, `slug`), generator paths, enabled core modules.
- `src/db/schema.ts`: Drizzle PG schema re-exporting `@strut/db/schema` and exporting `TENANT_SCOPED_TABLES` (`CORE_TENANT_TABLES` + client tables).
- `src/api/app.ts` & `src/api/server.ts`: Hono app composition (`createStrutApp`) and Bun HTTP server (default port `3001`).
- `src/web/App.tsx` & `src/web/main.tsx`: React 19 SPA entry, `StrutAdminShell`, custom nav/routes, and `createAdminPageRegistry`.
- `src/web/app.css`: Tailwind v4 + `@strut/tokens/tokens.css` + `@source` directives for Strut packages.
- `src/web/admin-overrides.ts`: Registry overrides for customized or ejected `@strut/admin-ui` pages.
- `src/__tests__/app.test.ts`: Bun API/unit test suite (`bunfig.toml` scopes `bun test` to `./src`).
- `e2e/smoke.spec.ts` & `playwright.config.ts`: Playwright E2E smoke suite.
- `bunfig.toml`, `drizzle.config.ts`, `tsconfig.json`, `vite.config.ts`: Toolchain configs.

## 3. Native Commands

- **Install:** `bun install` (requires `NPM_TOKEN` with `read:packages` for `@strut/*` on GitHub Packages)
- **Dev API / Web:** `bun run dev:api` | `bun run dev:web`
- **Verify:** `bun run typecheck` | `bun test` | `bun run build` | `bun run e2e`
- **Lint / Format:** N/A (not configured in default template)
- **Database & RLS:** `bun run db:generate` | `bun run db:migrate` | `bun run db:rls` (add `--dry-run` to inspect SQL)
- **Scaffold CRUD module:** `bunx strut gen:crud <slug> --fields "title:string,amount:money"` (supports `--dry-run`, `--remove`)
- **Eject admin page:** `bunx strut eject page <key>` (`overview`, `users`, `groups`, `rbac`, `workspaces`, `audit`, `notifications`, `settings`, `profile`, `approvals`, `webhooks`, `analytics`)
- **Upgrade Strut:** `bun update @strut/*` then `bunx strut upgrade`

## 4. Non-Negotiable Consumer Rules

- **Keep `node_modules/@strut/*` untouched:** Customize behavior in your app via `createStrutApp` modules in `src/api/app.ts`, register page overrides in `src/web/admin-overrides.ts`, or run `bunx strut eject page <key>`.
- **Preserve CLI markers:** Keep every `// @strut:client:*` comment marker in `src/db/schema.ts`, `src/api/app.ts`, `src/web/App.tsx`, and `src/web/admin-overrides.ts` intact so `strut gen:crud` and `strut eject` stay idempotent.
- **Schema & RLS discipline:** Keep `src/db/schema.ts` re-exporting `@strut/db/schema` and spreading `...CORE_TENANT_TABLES` into `TENANT_SCOPED_TABLES`. After any schema edit or `@strut/db` update, run `bun run db:generate` -> `bun run db:migrate` -> `bun run db:rls` (`DATABASE_URL` required). Use versioned migrations only; never run `db:push` in production.
- **Tailwind v4 `@source` directives:** Keep both `@source "../node_modules/@strut/ui-web/dist";` and `@source "../node_modules/@strut/admin-ui/dist";` in `src/web/app.css` so Strut component styles compile.
- **Strut tokens & MCP UI discovery:** Query `strut-mcp` (`search_ui`, `get_ui_code`, `get_tokens`) before creating new UI components. Import production UI from `@strut/ui-web`; use subpaths `@strut/ui-web/data-table`, `@strut/ui-web/command-palette`, `@strut/ui-web/theme-customizer`, and `@strut/ui-web/showcase` (marketing/AI blocks only when needed). Style strictly with `@strut/tokens` semantic classes (`bg-surface-canvas`, `bg-surface-elevated`, `bg-surface-secondary`, `border-border-hairline`, `text-text-primary`, `text-text-secondary`, `bg-accent-primary`, `text-text-inverse`, `shadow-[var(--strut-shadow-card)]`). Zero hardcoded hex colors; zero shadcn non-token classes (`bg-background`, `bg-muted`, `text-foreground`, bare `border`). Use sentence case for all headings, buttons, and labels.
- **Strict TypeScript & `Result<T, E>`:** Honor `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noImplicitReturns`, and `noFallthroughCasesInSwitch`. Write zero `any`, zero `!`, and zero unsafe `as` casts. Return `Result<T, E>` (`ok`/`err` from `@strut/core`) for domain/service failures instead of throwing.

## 5. Consumer Workflows (Context Pointer)

- **Workflow skill:** Read [`.agents/skills/client-workflow/SKILL.md`](.agents/skills/client-workflow/SKILL.md) before:
  1. Adding or removing a client CRUD business module (`strut gen:crud` + DB migration + RLS).
  2. Customizing or ejecting a built-in admin page (`admin-overrides.ts` / `strut eject page`).
  3. Upgrading `@strut/*` framework packages (`bun update` + migrations + RLS + `strut upgrade`).

## 6. Agent Guardrails

- **Smallest complete change:** Reuse `@strut/*` primitives and helpers; update every affected caller and test.
- **Evidence before claims:** Run `bun run typecheck`, `bun test`, and `bun run build` after final edits and verify exit code `0` with zero warnings before claiming completion.
- **No test gaming:** Never weaken assertions or skip tests to make checks pass.
- **Confirm irreversible actions:** Ask the user before running destructive database migrations, bulk deletes, or production changes.

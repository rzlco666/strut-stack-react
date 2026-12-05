---

name: client-workflow
description: Consumer workflows for Strut Framework apps. Use when adding or removing a client CRUD module (strut gen:crud), customizing or ejecting a built-in admin page (admin-overrides / strut eject), or upgrading @strut/* packages safely.
---

# Client Workflow — {{APP_NAME}} (`{{PROJECT_SLUG}}`)

Run the matching workflow below. Never modify files inside `node_modules/@strut/*`, and keep every `// @strut:client:*` marker comment intact.

## 1. Add or Remove a Client Business Module

1. Preview or execute the CRUD generator:
   - Add: `bunx strut gen:crud <slug> --fields "title:string,amount:money,status:enum(draft|paid)"` (pass `--dry-run` first to inspect changes).
   - Remove: `bunx strut gen:crud <slug> --remove`.
2. Verify generated/updated files:
   - `src/db/modules/<slug>.schema.ts` and `TENANT_SCOPED_TABLES` in `src/db/schema.ts`.
   - `src/api/modules/<slug>.module.ts` registered in `src/api/app.ts`.
   - `src/web/pages/<Pascal>Page.tsx` registered in `src/web/App.tsx`.
3. Refine business logic and UI using `@strut/tokens` semantic classes (query `strut-mcp` via `search_ui` and `get_ui_code` before building custom UI) and `Result<T, E>` error handling.
4. Apply database schema and tenant isolation:
   - `bun run db:generate`
   - `bun run db:migrate` (requires `DATABASE_URL`; skip only if DB is offline and report it explicitly)
   - `bun run db:rls` (or `bunx strut db:rls --dry-run` when offline to verify `ENABLE`/`FORCE ROW LEVEL SECURITY` SQL includes the new table)
5. Add or update tests in `src/__tests__/`.

**Completion criteria:**

- Schema, API module, and page are cleanly wired (or fully removed) with zero orphaned marker entries.
- `bunx strut db:rls --dry-run` outputs `ENABLE` and `FORCE ROW LEVEL SECURITY` for every tenant table.
- `bun run typecheck`, `bun test`, and `bun run build` exit `0`.

## 2. Customize or Eject an Admin Page

1. Choose the smallest override:
   - For light wrapping/composition, map the page key directly in `src/web/admin-overrides.ts`.
   - For full custom ownership, run `bunx strut eject page <key>` (allowed keys: `overview`, `users`, `groups`, `rbac`, `workspaces`, `audit`, `notifications`, `settings`, `profile`, `approvals`, `webhooks`, `analytics`).
2. Before authoring new UI elements, query `strut-mcp` (`search_ui`, `get_ui_code`, `get_tokens`) to reuse `@strut/ui-web` primitives.
3. Style exclusively with `@strut/tokens` semantic classes (zero hardcoded hex, zero shadcn non-token classes) and sentence case copy.
4. Keep strict TypeScript (`exactOptionalPropertyTypes`, zero `any`/`!`/unsafe `as`).

**Completion criteria:**

- Custom/ejected page is registered in `src/web/admin-overrides.ts` and nothing under `node_modules/@strut/*` was edited.
- Zero hardcoded hex or non-token utility classes appear in the modified page.
- `bun run typecheck`, `bun test`, and `bun run build` exit `0`.

## 3. Upgrade `@strut/*` Packages Safely

1. Update framework dependencies: `bun update @strut/*`.
2. Sync schema changes and PostgreSQL RLS policies:
   - `bun run db:generate`
   - `bun run db:migrate`
   - `bun run db:rls` (or `bunx strut db:rls --dry-run` if DB is unavailable)
3. Run the idempotent Strut upgrade codemod: `bunx strut upgrade` (checks Tailwind `@source` directives in `src/web/app.css`, `CORE_TENANT_TABLES` spread in `src/db/schema.ts`, and `db:*` scripts in `package.json`).
4. Verify full health: `bun run typecheck`, `bun test`, `bun run build`, and `bun run e2e` (when Playwright browsers/server are available).

**Completion criteria:**

- `bunx strut upgrade` reports every check as `ok` on a follow-up run (`changedCount === 0`).
- Migrations and RLS policies reflect any new `@strut/db` tables.
- `bun run typecheck`, `bun test`, and `bun run build` exit `0` (state clearly if `db:migrate`/`e2e` were skipped due to offline environment).

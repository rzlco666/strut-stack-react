---

name: strut-crud-module
description: "Generate or remove a full-stack tenant-scoped CRUD vertical slice (Drizzle schema, PostgreSQL RLS, Hono Clean Architecture module, React page) in the Strut monorepo (bun run gen:crud) or an external consumer app (bunx strut gen:crud)."
---

# Strut CRUD Module

Always generate vertical slices with the generator instead of hand-wiring partial layers.
Supported `--fields` types: `string`, `number`, `money`, `boolean`, `date`, `enum(a|b)`.
Slugs match `/^[a-z][a-z0-9-]{1,30}$/` (non-reserved); fields exclude `id`, `createdAt`, `updatedAt`.

## Branch A — Strut monorepo

1. Preview generation (or removal) first:

   ```bash
   bun run gen:crud --name <slug> --fields "title:string,amountCents:money,status:enum(draft|paid)" --dry-run
   # Or from JSON spec: bun run gen:crud --spec path/to/spec.json --dry-run
   # Remove cleanly:    bun run gen:crud --remove <slug> --dry-run
   ```
2. Run without `--dry-run` (pass `--force` only when intentionally overwriting generated files).
3. Verify all 11 generated files and all 9 `@strut:gen:*` marker insertions:
   - `packages/core/src/index.ts` (`// @strut:gen:core-exports`)
   - `packages/core/src/rbac/permissions.ts` (`// @strut:gen:permissions`)
   - `packages/core/src/i18n/en.ts` (`// @strut:gen:i18n-en`)
   - `packages/core/src/i18n/id.ts` (`// @strut:gen:i18n-id`)
   - `packages/db/src/schema/index.ts` (`// @strut:gen:db-schema`)
   - `packages/db/src/schema/rls.ts` (`// @strut:gen:rls-tables`)
   - `packages/api/src/app.ts` (`// @strut:gen:api-modules`)
   - `apps/web/src/router.tsx` (`// @strut:gen:web-routes`)
   - `apps/web/src/components/layout/nav-config.ts` (`// @strut:gen:web-nav` — auto-registers in sidebar and Navigation Studio via `syncWorkspaceNavWithCatalog()` with `inferIconName()`)
4. Customize business logic, Drizzle columns, and EN/ID copy while keeping 100% key parity between `en.ts` and `id.ts`.
   - When modifying `packages/core/src/i18n/{en,id}.ts` before browser verification, delete `apps/web/node_modules/.vite` and restart `bun run dev`.
5. Run verification:

   ```bash
   bun run check:all
   ```

   When verifying against live PostgreSQL, also run:

   ```bash
   bun run db:push
   bun run --filter @strut/db db:rls
   RUN_PG_TESTS=1 bun --env-file=.env test packages/api/src/__tests__/api-postgres.test.ts
   ```

## Branch B — External consumer app

1. Confirm `strut.config.ts` defines `paths.schema`, `paths.rlsTables`, `paths.apiApp`, `paths.modulesDir`, and `paths.pagesDir`.
2. Preview, then generate (or remove with `--remove`):

   ```bash
   bunx strut gen:crud <slug> --fields "title:string,amountCents:money" --dry-run
   bunx strut gen:crud <slug> --fields "title:string,amountCents:money"
   ```

   (`--name <slug>` is accepted interchangeably with the positional `<slug>`.)
3. Verify the 3 generated module files (`src/db/modules/<slug>.schema.ts`, `src/api/modules/<slug>.module.ts`, `src/web/pages/<Pascal>Page.tsx`) and the 7 `@strut:client:*` markers across `src/db/schema.ts` (including `TENANT_SCOPED_TABLES`), `src/api/app.ts`, and `src/web/App.tsx`.
4. Generate and apply migrations plus RLS policies:

   ```bash
   bun run db:generate
   bun run db:migrate
   bun run db:rls
   ```
5. Verify the consumer app:

   ```bash
   bun run typecheck
   bun test
   bun run build
   ```

## Completion criteria

- Every generated file and marker patch (`9` in monorepo, `7` in consumer app) is present and formatted cleanly.
- Table slug is registered in `packages/db/src/schema/rls.ts` (monorepo) or `TENANT_SCOPED_TABLES` (consumer app), and `Update*Schema` omits `workspaceId`.
- Monorepo: `en.ts` and `id.ts` have 100% key parity; `bun run check:all` exits 0 with 0 warnings.
- Consumer app: `db:generate`, `db:migrate`, `db:rls` (or `--dry-run` if offline), `typecheck`, `test`, and `build` exit 0.

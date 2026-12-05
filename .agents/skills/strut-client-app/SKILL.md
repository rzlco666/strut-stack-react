---

name: strut-client-app
description: "Scaffold, configure, customize, or upgrade an external Strut client application using create-strut, GitHub Packages or offline tarballs, strut upgrade, strut eject, Drizzle and RLS migrations, and strut-mcp."
---

# External Strut Client App Workflow

## Branch A — Scaffold a new client app

1. Choose package resolution mode:
   - **GitHub Packages (default)**: export `NPM_TOKEN` (PAT with `read:packages`, or `secrets.GITHUB_TOKEN` in Actions), then run:

     ```bash
     bunx create-strut <dir> --name "<App Name>" --slug <app-slug> --version "^0.2.0"
     ```

     Verify `bunfig.toml` configures:

     ```toml
     [install.scopes]
     "@strut" = { url = "https://npm.pkg.github.com", token = "$NPM_TOKEN" }
     ```
   - **Offline local tarballs** (pre-publish testing or air-gapped):

     ```bash
     bunx create-strut <dir> --name "<App Name>" --local-tarballs <tarball-dir>
     ```

     This rewrites `@strut/*` dependencies and `overrides` in `package.json` to `file:...tgz` and removes `[install.scopes]` from `bunfig.toml`.
2. Install dependencies and initialize database:

   ```bash
   cd <dir>
   bun install
   bun run db:generate
   bun run db:migrate
   bun run db:rls
   ```

   Use `bunx strut db:rls --dry-run` to inspect generated RLS SQL before connecting to PostgreSQL.

## Branch B — Configure consumer `strut-mcp`

Point the project's MCP client at `bunx strut-mcp` with `STRUT_ROOT` set to the consumer repo root (optional when launched from repo root). `strut-mcp` auto-discovers `node_modules/@strut/ui-web/catalog.json` and `node_modules/@strut/tokens`.

## Branch C — Upgrade an existing client app

Follow the Laravel-style upgrade sequence in order:

1. Update framework packages:

   ```bash
   bun update @strut/*
   ```
2. Preview, then run the idempotent upgrade codemod:

   ```bash
   bunx strut upgrade --dry-run
   bunx strut upgrade
   ```

   Confirm all 3 checks report `ok` or `updated`:
   - `tailwind-source-directives` in `src/web/app.css`: ensures `@source "../node_modules/@strut/ui-web/dist";` and `@source "../node_modules/@strut/admin-ui/dist";` exist so Tailwind v4 scans compiled Strut classes.
   - `core-tenant-tables-composition` in `src/db/schema.ts`: ensures `import { CORE_TENANT_TABLES } from "@strut/db/schema";` and `...CORE_TENANT_TABLES` inside `TENANT_SCOPED_TABLES`.
   - `db-scripts` in `package.json`: ensures `db:generate`, `db:migrate`, and `db:rls` scripts exist.
3. Generate and apply schema + RLS updates:

   ```bash
   bun run db:generate
   bun run db:migrate
   bun run db:rls
   ```
4. Verify the upgraded app:

   ```bash
   bun run typecheck
   bun test
   bun run build
   ```

## Branch D — Customize modules and admin pages

- **API modules**: compose `modules`, `overrides`, and `excludeModules` in `createStrutApp()` inside `src/api/app.ts`; add custom CRUD slices via `bunx strut gen:crud <slug> --fields "..."`.
- **Admin UI pages**: override via `src/web/admin-overrides.ts` or eject with `bunx strut eject page <pageKey>`.

## Completion criteria

- `bun install` resolves every `@strut/*` package cleanly (GitHub Packages or local tarballs).
- `src/web/app.css` contains both `@source` directives and `src/db/schema.ts` spreads `CORE_TENANT_TABLES` into `TENANT_SCOPED_TABLES`.
- `db:generate`, `db:migrate`, `db:rls` (or `--dry-run` when offline), `bun run typecheck`, `bun test`, and `bun run build` exit 0.

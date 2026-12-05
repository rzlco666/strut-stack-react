---

name: packaging-and-upgrades
description: "Enforces the monorepo package DAG, publishable @strut/* dist/tarball contracts, and consumer upgrade/Tailwind/Drizzle workflows when changing package.json, exports, builds, or CLI templates."
---

# Packaging, DAG & Consumer Upgrades

## Monorepo Package DAG

Import strictly downward along the dependency graph — zero upward imports or cycles:

- **Core stack**: `@strut/tokens -> @strut/core -> @strut/db -> @strut/api -> apps/web`.
- **UI stack**: `@strut/tokens -> @strut/ui-web -> @strut/admin-ui` (`@strut/admin-ui` also peers `@strut/core`).
- **Tooling**: `@strut/cli` and `@strut/mcp-server` stay decoupled from `apps/web` and `@strut/api`.
- **Server-safe boundary**: Keep React and `@tanstack/react-query` isolated to `@strut/core/hooks` (optional `peerDependencies`) so `@strut/db` and `@strut/api` stay React-free.

## Publishable `@strut/*` Package Contract

Every publishable package under `packages/*` must satisfy these 5 release contracts:

1. **Dual compiled outputs**: Emit `dist/*.js` via `bun build ... --packages=external` and `dist/*.d.ts` via `tsc -p tsconfig.build.json --emitDeclarationOnly` (`bun run build:packages`). Point `main`, `types`, and `exports` strictly at `./dist/*`.
2. **Manifest whitelist & registry**: Declare `files` explicitly (`dist`, `README.md`, plus `catalog.json` in `@strut/ui-web`, `src/tokens.css` in `@strut/tokens`, `drizzle` in `@strut/db`, `templates` in `@strut/cli`) and set `publishConfig` to `registry: "https://npm.pkg.github.com"`, `access: "restricted"`.
3. **Aligned `peerDependencies`**: Keep shared singleton versions aligned across packages (`react`/`react-dom` `^19.x`, `drizzle-orm` `^0.45.0`, `pg` `^8.16.0`, `hono` `^4.13.0`, `zod` `^4.6.0`, `@tanstack/react-query` `^5.108.0`, `motion` `^14.14.0`).
4. **Zero `workspace:*` leaks**: Publish exclusively with `bun publish` so Bun rewrites `workspace:*` to concrete semver ranges. Audit packed tarballs with `bun pm pack` and verify `0` `workspace:*` references remain.
5. **Changesets versioning**: Manage version bumps and release changelogs via Changesets (`.changeset/`).

## Consumer Upgrade Contract

Preserve zero-fork, repeatable upgrades for downstream client apps:

- **Immutable packages**: Keep `node_modules/@strut/*` untouched; customize apps via `createStrutApp` modules/overrides, `StrutPorts`, CSS token overrides, and `createAdminPageRegistry`.
- **Composed Drizzle schema**: Re-export `export * from "@strut/db/schema"` alongside consumer tables in the app schema entry, and pass `[...CORE_TENANT_TABLES, ...appTenantTables]` to `applyRlsPolicies` (`@strut/db`).
- **Migration pipeline**: Run `db:generate` -> `db:migrate` -> `db:rls` in staging and production; reserve `db:push` strictly for local development prototyping.
- **Tailwind v4 class scanning**: Include both compiled UI dist folders in the consumer CSS entry so Tailwind v4 emits all component utility classes:

```css
@source "../node_modules/@strut/ui-web/dist";
@source "../node_modules/@strut/admin-ui/dist";
```

- **Client page ejection**: Run `strut eject [page] <pageKey>` (`@strut/cli`) to scaffold an editable local copy, then register it in `createAdminPageRegistry` overrides.

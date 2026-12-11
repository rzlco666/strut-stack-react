# `@strut/db`

PostgreSQL database layer for Strut Framework powered by Drizzle ORM and `pg`. Provides the base schema (auth, workspaces, RBAC, groups, audit, notifications, settings, enterprise modules, and battery tables), Native RLS helpers, deterministic SQL migration runner, and seed utilities.

## Exports

- `@strut/db` — `createDb`, `withTenantDb`, `withSystemDb`, `applyTenantRls`, `applyRlsPolicies`, `runMigrations`, schema, and seed helpers.
- `@strut/db/schema` — Drizzle PG tables, `tenantRlsPolicy`, `CORE_TENANT_TABLES`, `TENANT_SCOPED_TABLES`, and battery tables (`strutJobs`, `strutRateLimits`, `strutCache`, `strutWorkspaceInvites`).
- `@strut/db/rls` — `tenantRlsPolicy`, `buildRlsStatements`, `applyRlsPolicies`, `assertSafeSqlIdentifier`.
- `@strut/db/migrate` — `runMigrations` and `defaultMigrationsFolder`.
- `@strut/db/workspace-bootstrap` — Neutral default app settings for new workspaces (ship-core; not reference seed data). System role templates live in `@strut/core` (`buildTenantSystemRoles`).
- `@strut/db/seed-data` / `@strut/db/seed-enterprise` — Reference/demo seed fixtures and `seedStrutDatabase` runner (`seed-runtime.ts`, `db:seed` CLI).

## Peer Dependencies

Install `drizzle-orm` (`^0.45.0`) and `pg` (`^8.16.0`) in your consumer app.

## Composed Drizzle Schema (Consumer Apps)

Re-export `@strut/db/schema` alongside your app's business tables so framework tables and business tables share **one single SQL migration history** and safe foreign keys:

```ts
// src/db/schema.ts
import { CORE_TENANT_TABLES } from "@strut/db/schema";
import { invoices } from "./modules/invoices.schema";

export * from "@strut/db/schema";
export * from "./modules/invoices.schema";

export const TENANT_SCOPED_TABLES = [
  ...CORE_TENANT_TABLES,
  "invoices",
] as const;
```

## Multi-Tenant Transactions & Native RLS

```ts
import { createDb, withSystemDb, withTenantDb } from "@strut/db";
import { applyRlsPolicies } from "@strut/db/rls";

const databaseUrl = process.env.DATABASE_URL ?? "";
const db = createDb(databaseUrl);

// Scopes PostgreSQL transaction via SET LOCAL app.tenant_id (PgBouncer-safe).
// Always await queries sequentially on `tx` — never use Promise.all on a single tx.
const rows = await withTenantDb(db, workspaceId, async (tx) => {
  return tx.query.roles.findMany();
});

// Apply ENABLE + FORCE ROW LEVEL SECURITY and policies across all tenant tables:
await applyRlsPolicies({
  databaseUrl,
  tables: TENANT_SCOPED_TABLES,
});
```

## Scripts (Monorepo)

- `bun run --filter @strut/db db:generate` — Generate versioned SQL migrations (`drizzle-kit generate`).
- `bun run --filter @strut/db db:migrate` — Apply SQL migrations (`src/migrate.ts`).
- `bun run --filter @strut/db db:rls` — Apply `FORCE ROW LEVEL SECURITY` and `strut_app` role (`src/apply-rls.ts`).
- `bun run db:push` / `bun run db:seed` — Push schema & run seed scripts.

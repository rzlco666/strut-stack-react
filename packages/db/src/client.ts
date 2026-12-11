import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { STRUT_SYSTEM_ROLE, STRUT_TENANT_ROLE } from "./schema/rls";
import { getTenantSession, runWithTenantSession } from "./tenant-session";

export function createDb(databaseUrl: string) {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 20,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 10_000,
  });
  return drizzle(pool, { schema });
}

export type StrutDb = ReturnType<typeof createDb>;
export type StrutTx = Parameters<Parameters<StrutDb["transaction"]>[0]>[0];
export type StrutDbOrTx = StrutDb | StrutTx;

/**
 * Runs a callback inside a transaction scoped to `workspaceId` via PostgreSQL
 * transaction-local config (`SET LOCAL app.tenant_id`). Safe for PgBouncer transaction pooling.
 */
export async function withTenantDb<T>(
  db: StrutDb,
  workspaceId: string,
  fn: (tx: StrutTx) => Promise<T>,
): Promise<T> {
  const active = getTenantSession();
  if (active) {
    if (active.workspaceId !== workspaceId) {
      throw new Error(
        `Nested withTenantDb workspace mismatch: ${active.workspaceId} vs ${workspaceId}`,
      );
    }
    return fn(active.tx);
  }

  return db.transaction(async (tx) => {
    await tx.execute(sql.raw(`SET LOCAL ROLE ${STRUT_TENANT_ROLE}`));
    await tx.execute(
      sql`SELECT set_config('app.tenant_id', ${workspaceId}, true)`,
    );
    return runWithTenantSession({ workspaceId, tx }, () => fn(tx));
  });
}

/**
 * Runs a callback inside a transaction as `strut_system` (BYPASSRLS) for auth/session
 * resolution, workspace provisioning, and seeding.
 */
export async function withSystemDb<T>(
  db: StrutDb,
  fn: (tx: StrutTx) => Promise<T>,
): Promise<T> {
  const tenant = getTenantSession();
  if (tenant) {
    const { workspaceId, tx } = tenant;
    return tx.transaction(async (sp) => {
      await sp.execute(sql.raw(`SET LOCAL ROLE ${STRUT_SYSTEM_ROLE}`));
      const result = await fn(sp);
      await sp.execute(sql.raw(`SET LOCAL ROLE ${STRUT_TENANT_ROLE}`));
      await sp.execute(
        sql`SELECT set_config('app.tenant_id', ${workspaceId}, true)`,
      );
      return result;
    });
  }
  return db.transaction(async (tx) => {
    await tx.execute(sql.raw(`SET LOCAL ROLE ${STRUT_SYSTEM_ROLE}`));
    return fn(tx);
  });
}

/** Reuse request tenant tx when ids match; flip to system role on the same tx when they differ. */
export async function withTenantScope<T>(
  db: StrutDb,
  workspaceId: string,
  fn: (tx: StrutTx) => Promise<T>,
): Promise<T> {
  const active = getTenantSession();
  if (active?.workspaceId === workspaceId) {
    return fn(active.tx);
  }
  if (active) {
    return withSystemDb(db, fn);
  }
  return withTenantDb(db, workspaceId, fn);
}

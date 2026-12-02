import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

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
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.tenant_id', ${workspaceId}, true)`,
    );
    return fn(tx);
  });
}

/**
 * Runs a callback inside a transaction with RLS bypass enabled (`SET LOCAL app.bypass_rls = 'on'`)
 * strictly for cross-tenant auth/session resolution, workspace provisioning, and seeding.
 */
export async function withSystemDb<T>(
  db: StrutDb,
  fn: (tx: StrutTx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.bypass_rls', 'on', true)`);
    return fn(tx);
  });
}

import { performance } from "node:perf_hooks";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { applyTenantRls } from "./apply-rls";
import type { StrutDb } from "./client";
import { defaultMigrationsFolder } from "./migrate";
import * as schema from "./schema";
import { seedStrutDatabase } from "./seed-runtime";

/** Times `seedStrutDatabase` on a fresh PGlite after migrate + RLS roles. */
export async function benchSeedDatabaseMs(): Promise<{ ms: number }> {
  const client = new PGlite();
  const orm = drizzle(client, { schema });
  const db = orm as unknown as StrutDb;
  await migrate(orm, { migrationsFolder: defaultMigrationsFolder() });
  await applyTenantRls(db);
  const started = performance.now();
  await seedStrutDatabase(db);
  const ms = performance.now() - started;
  await client.close();
  return { ms };
}

import { sql } from "drizzle-orm";
import { createDb, type StrutDb } from "./client";
import { TENANT_SCOPED_TABLE_COLS } from "./schema/rls";

export async function applyTenantRls(db: StrutDb): Promise<void> {
  for (const { table, column } of TENANT_SCOPED_TABLE_COLS) {
    await db.execute(
      sql.raw(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`),
    );
    await db.execute(
      sql.raw(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`),
    );
    await db.execute(
      sql.raw(
        `DROP POLICY IF EXISTS "${table}_tenant_isolation" ON "${table}"`,
      ),
    );
    await db.execute(
      sql.raw(
        `CREATE POLICY "${table}_tenant_isolation" ON "${table}" AS PERMISSIVE FOR ALL TO public USING (coalesce(current_setting('app.bypass_rls', true), '') = 'on' OR "${column}" = nullif(current_setting('app.tenant_id', true), '')) WITH CHECK (coalesce(current_setting('app.bypass_rls', true), '') = 'on' OR "${column}" = nullif(current_setting('app.tenant_id', true), ''))`,
      ),
    );
  }
  await db.execute(
    sql.raw(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'strut_app') THEN
          CREATE ROLE strut_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        END IF;
      END
      $$;
    `),
  );
  await db.execute(sql.raw("GRANT USAGE ON SCHEMA public TO strut_app"));
  await db.execute(
    sql.raw(
      "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO strut_app",
    ),
  );
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required to run db:rls");
    process.exit(1);
  }
  const db = createDb(url);
  await applyTenantRls(db);
  console.log("Tenant RLS policies & strut_app role applied.");
  process.exit(0);
}

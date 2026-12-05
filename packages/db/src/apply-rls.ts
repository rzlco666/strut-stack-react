import type { StrutDb } from "./client";
import { applyRlsPolicies } from "./rls-runner";
import { TENANT_SCOPED_TABLE_COLS } from "./schema/rls";

export async function applyTenantRls(db: StrutDb): Promise<void> {
  await applyRlsPolicies({ db, tables: TENANT_SCOPED_TABLE_COLS });
}

if (import.meta.main) {
  const dryRun = process.argv.includes("--dry-run");
  if (dryRun) {
    const res = await applyRlsPolicies({
      tables: TENANT_SCOPED_TABLE_COLS,
      dryRun: true,
    });
    console.log(res.statements.join(";\n"));
    process.exit(0);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required to run db:rls");
    process.exit(1);
  }
  await applyRlsPolicies({
    databaseUrl: url,
    tables: TENANT_SCOPED_TABLE_COLS,
  });
  console.log("Tenant RLS policies & strut_app role applied.");
  process.exit(0);
}

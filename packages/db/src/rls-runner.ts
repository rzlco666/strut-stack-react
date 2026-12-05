import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { StrutDb } from "./client";

const SAFE_SQL_IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/;

export interface RlsTableSpec {
  readonly table: string;
  readonly column: string;
}

export interface ApplyRlsOptions {
  databaseUrl?: string;
  tables: readonly (string | RlsTableSpec)[];
  roleName?: string;
  dryRun?: boolean;
  db?: StrutDb;
}

export interface ApplyRlsResult {
  statements: string[];
  applied: boolean;
}

export function assertSafeSqlIdentifier(value: string, label: string): string {
  if (!SAFE_SQL_IDENTIFIER_RE.test(value)) {
    throw new Error(
      `Unsafe SQL ${label} identifier "${value}". Must match /^[a-z_][a-z0-9_]*$/.`,
    );
  }
  return value;
}

function normalizeTableSpec(entry: string | RlsTableSpec): RlsTableSpec {
  if (typeof entry === "string") {
    const table = assertSafeSqlIdentifier(entry, "table");
    const column = table === "app_settings" ? "id" : "workspace_id";
    return { table, column };
  }
  return {
    table: assertSafeSqlIdentifier(entry.table, "table"),
    column: assertSafeSqlIdentifier(entry.column, "column"),
  };
}

export function buildRlsStatements(
  tables: readonly (string | RlsTableSpec)[],
  roleName = "strut_app",
): string[] {
  const safeRole = assertSafeSqlIdentifier(roleName, "role");
  const seen = new Set<string>();
  const statements: string[] = [];

  for (const entry of tables) {
    const { table, column } = normalizeTableSpec(entry);
    if (seen.has(table)) continue;
    seen.add(table);

    statements.push(
      `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`,
      `ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`,
      `DROP POLICY IF EXISTS "${table}_tenant_isolation" ON "${table}"`,
      `CREATE POLICY "${table}_tenant_isolation" ON "${table}" AS PERMISSIVE FOR ALL TO public USING (coalesce(current_setting('app.bypass_rls', true), '') = 'on' OR "${column}" = nullif(current_setting('app.tenant_id', true), '')) WITH CHECK (coalesce(current_setting('app.bypass_rls', true), '') = 'on' OR "${column}" = nullif(current_setting('app.tenant_id', true), ''))`,
    );
  }

  statements.push(
    `DO $$\nBEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${safeRole}') THEN\n    CREATE ROLE "${safeRole}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;\n  END IF;\nEND\n$$;`,
    `GRANT USAGE ON SCHEMA public TO "${safeRole}"`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${safeRole}"`,
  );

  return statements;
}

export async function applyRlsPolicies(
  options: ApplyRlsOptions,
): Promise<ApplyRlsResult> {
  const statements = buildRlsStatements(
    options.tables,
    options.roleName ?? "strut_app",
  );

  if (options.dryRun) {
    return { statements, applied: false };
  }

  if (options.db) {
    for (const stmt of statements) {
      await options.db.execute(sql.raw(stmt));
    }
    return { statements, applied: true };
  }

  if (!options.databaseUrl) {
    throw new Error(
      "databaseUrl or db is required to apply RLS policies when dryRun is false.",
    );
  }

  const pool = new Pool({
    connectionString: options.databaseUrl,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });
  try {
    const db = drizzle(pool);
    for (const stmt of statements) {
      await db.execute(sql.raw(stmt));
    }
    return { statements, applied: true };
  } finally {
    await pool.end();
  }
}

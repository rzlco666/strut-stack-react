import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadStrutConfig } from "../config";

export interface DbRlsOptions {
  cwd: string;
  dryRun?: boolean;
  databaseUrl?: string;
  roleName?: string;
}

export interface DbRlsResult {
  tables: string[];
  statements: string[];
  applied: boolean;
  dryRun: boolean;
}

const SAFE_SQL_IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

const BUILTIN_CORE_TENANT_TABLES: readonly string[] = [
  "workspace_members",
  "roles",
  "role_permissions",
  "groups",
  "user_groups",
  "user_roles",
  "group_roles",
  "records",
  "record_comments",
  "saved_views",
  "approval_requests",
  "webhook_endpoints",
  "webhook_deliveries",
  "audit_logs",
  "app_settings",
  "api_keys",
  "notifications",
  "workspace_navigation",
  "user_navigation_prefs",
  "strut_workspace_invites",
];

function assertSafeIdentifier(value: string, label: string): void {
  if (!SAFE_SQL_IDENTIFIER.test(value)) {
    throw new Error(
      `Unsafe SQL ${label} "${value}". Must match /^[a-z_][a-z0-9_]*$/.`,
    );
  }
}

export function extractTenantTablesFromSchema(schemaContent: string): string[] {
  const arrayMatch =
    /TENANT_SCOPED_TABLES\s*(?::[^=]+)?=\s*\[([\s\S]*?)\]/m.exec(schemaContent);
  if (!arrayMatch?.[1]) {
    throw new Error(
      "Could not find TENANT_SCOPED_TABLES array in schema file.",
    );
  }
  const body = arrayMatch[1];
  const tables = new Set<string>();

  if (body.includes("CORE_TENANT_TABLES")) {
    for (const coreTable of BUILTIN_CORE_TENANT_TABLES) {
      tables.add(coreTable);
    }
  }

  for (const match of body.matchAll(/["']([^"']+)["']/g)) {
    const candidate = match[1];
    if (candidate) {
      assertSafeIdentifier(candidate, "table name");
      tables.add(candidate);
    }
  }

  return Array.from(tables);
}

const STRUT_SYSTEM_ROLE = "strut_system";

function tenantIsolationPredicate(column: string): string {
  return `"${column}" = nullif(current_setting('app.tenant_id', true), '')`;
}

export function buildRlsStatements(
  tables: readonly string[],
  roleName = "strut_app",
): string[] {
  assertSafeIdentifier(roleName, "role name");
  assertSafeIdentifier(STRUT_SYSTEM_ROLE, "role name");
  const statements: string[] = [];

  for (const table of tables) {
    assertSafeIdentifier(table, "table name");
    const column = table === "app_settings" ? "id" : "workspace_id";
    const predicate = tenantIsolationPredicate(column);
    statements.push(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;`);
    statements.push(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY;`);
    statements.push(
      `DROP POLICY IF EXISTS "${table}_tenant_isolation" ON "${table}";`,
    );
    statements.push(
      `CREATE POLICY "${table}_tenant_isolation" ON "${table}" AS PERMISSIVE FOR ALL TO public USING (${predicate}) WITH CHECK (${predicate});`,
    );
  }

  statements.push(
    `DO $$\nBEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${roleName}') THEN\n    CREATE ROLE "${roleName}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;\n  END IF;\n  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${STRUT_SYSTEM_ROLE}') THEN\n    CREATE ROLE "${STRUT_SYSTEM_ROLE}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;\n  END IF;\n  EXECUTE format('GRANT %I TO %I', '${roleName}', current_user);\n  EXECUTE format('GRANT %I TO %I', '${STRUT_SYSTEM_ROLE}', current_user);\nEND\n$$;`,
  );
  statements.push(`GRANT USAGE ON SCHEMA public TO "${roleName}";`);
  statements.push(
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${roleName}";`,
  );
  statements.push(`GRANT USAGE ON SCHEMA public TO "${STRUT_SYSTEM_ROLE}";`);
  statements.push(
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "${STRUT_SYSTEM_ROLE}";`,
  );

  return statements;
}

interface PgPoolLike {
  query(sqlText: string): Promise<unknown>;
  end(): Promise<void>;
}

async function createPgPool(connectionString: string): Promise<PgPoolLike> {
  const pkgName = "pg";
  const mod: unknown = await import(pkgName);
  if (typeof mod !== "object" || mod === null || !("Pool" in mod)) {
    throw new Error('Package "pg" is required to apply RLS policies.');
  }
  const PoolCtor = Reflect.get(mod, "Pool");
  if (typeof PoolCtor !== "function") {
    throw new Error('Invalid "pg" Pool export.');
  }
  const instance: unknown = Reflect.construct(PoolCtor, [{ connectionString }]);
  if (
    typeof instance !== "object" ||
    instance === null ||
    typeof Reflect.get(instance, "query") !== "function" ||
    typeof Reflect.get(instance, "end") !== "function"
  ) {
    throw new Error('Invalid "pg" Pool instance.');
  }
  return {
    query: (sqlText: string) =>
      Promise.resolve(
        Reflect.apply(Reflect.get(instance, "query"), instance, [sqlText]),
      ),
    end: () =>
      Promise.resolve(
        Reflect.apply(Reflect.get(instance, "end"), instance, []),
      ).then(() => undefined),
  };
}

export async function runDbRls(options: DbRlsOptions): Promise<DbRlsResult> {
  const cwd = resolve(options.cwd);
  const dryRun = Boolean(options.dryRun);
  const roleName = options.roleName ?? "strut_app";
  const config = await loadStrutConfig(cwd);
  const schemaPath = resolve(cwd, config.paths.rlsTables);

  if (!existsSync(schemaPath)) {
    throw new Error(`Schema file not found: ${schemaPath}`);
  }

  const schemaContent = readFileSync(schemaPath, "utf8");
  const tables = extractTenantTablesFromSchema(schemaContent);
  const statements = buildRlsStatements(tables, roleName);

  if (dryRun) {
    return {
      tables,
      statements,
      applied: false,
      dryRun: true,
    };
  }

  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is required when running db:rls without --dry-run.",
    );
  }

  const pool = await createPgPool(databaseUrl);
  try {
    for (const statement of statements) {
      await pool.query(statement);
    }
  } finally {
    await pool.end();
  }

  return {
    tables,
    statements,
    applied: true,
    dryRun: false,
  };
}

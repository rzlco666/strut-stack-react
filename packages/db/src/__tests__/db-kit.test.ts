import { describe, expect, test } from "bun:test";
import { getTableConfig } from "drizzle-orm/pg-core";
import {
  applyRlsPolicies,
  assertSafeSqlIdentifier,
  buildRlsStatements,
  CORE_TENANT_TABLES,
  defaultMigrationsFolder,
  runMigrations,
  strutCache,
  strutJobs,
  strutRateLimits,
  strutWorkspaceInvites,
  TENANT_SCOPED_TABLE_COLS,
  TENANT_SCOPED_TABLES,
} from "../index";
import { seedLoginFor } from "../seed-data";

describe("seed demo logins", () => {
  test("seedLoginFor resolves canonical demo credentials by alias", () => {
    expect(seedLoginFor("novaManager")).toEqual({
      email: "nova.manager@strut.dev",
      password: "Member123!",
    });
    expect(seedLoginFor("platformAdmin").email).toBe(
      "platform.admin@strut.dev",
    );
  });
});

describe("db-kit: RLS runner", () => {
  test("applyRlsPolicies dryRun generates deterministic SQL without DB connection", async () => {
    const result = await applyRlsPolicies({
      dryRun: true,
      tables: ["records", "app_settings", "records", "custom_orders"],
      roleName: "custom_app_role",
    });

    expect(result.applied).toBe(false);
    // 3 unique tables * 4 statements + 5 role/grant statements = 17
    expect(result.statements).toHaveLength(17);
    expect(result.statements[0]).toBe(
      'ALTER TABLE "records" ENABLE ROW LEVEL SECURITY',
    );
    expect(result.statements[1]).toBe(
      'ALTER TABLE "records" FORCE ROW LEVEL SECURITY',
    );
    expect(result.statements[3]).toContain('"workspace_id" = nullif');
    // app_settings uses "id" as tenant column
    expect(result.statements[7]).toContain(
      'CREATE POLICY "app_settings_tenant_isolation" ON "app_settings"',
    );
    expect(result.statements[7]).toContain('"id" = nullif');
    // custom role name applied
    expect(result.statements[12]).toContain("rolname = 'custom_app_role'");
    expect(result.statements[12]).toContain("strut_system");
    expect(result.statements[13]).toBe(
      'GRANT USAGE ON SCHEMA public TO "custom_app_role"',
    );
  });

  test("rejects unsafe SQL identifiers to prevent SQL injection", async () => {
    const unsafeInputs = [
      "records; DROP TABLE users;--",
      "Records",
      "1bad_table",
      "bad-dash",
      'quote"name',
      "space name",
      "",
    ];

    for (const bad of unsafeInputs) {
      expect(() => assertSafeSqlIdentifier(bad, "table")).toThrow();
      await expect(
        applyRlsPolicies({ dryRun: true, tables: [bad] }),
      ).rejects.toThrow(/Unsafe SQL table identifier/);
    }

    await expect(
      applyRlsPolicies({
        dryRun: true,
        tables: ["records"],
        roleName: "bad;role",
      }),
    ).rejects.toThrow(/Unsafe SQL role identifier/);

    await expect(
      applyRlsPolicies({
        dryRun: true,
        tables: [{ table: "records", column: "bad;col" }],
      }),
    ).rejects.toThrow(/Unsafe SQL column identifier/);
  });

  test("throws if databaseUrl and db are both omitted when dryRun is false", async () => {
    await expect(applyRlsPolicies({ tables: ["records"] })).rejects.toThrow(
      /databaseUrl or db is required/,
    );
  });

  test("buildRlsStatements works with CORE_TENANT_TABLES composition", () => {
    const composed = [...CORE_TENANT_TABLES, "invoices"];
    const statements = buildRlsStatements(composed);
    expect(statements.length).toBe(composed.length * 4 + 5);
    expect(
      statements.some((s) =>
        s.includes('ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY'),
      ),
    ).toBe(true);
    expect(
      statements.some((s) =>
        s.includes(
          'ALTER TABLE "strut_workspace_invites" ENABLE ROW LEVEL SECURITY',
        ),
      ),
    ).toBe(true);
  });
});

describe("db-kit: CORE_TENANT_TABLES & migrations", () => {
  test("CORE_TENANT_TABLES includes all core tables and strut_workspace_invites", () => {
    expect(CORE_TENANT_TABLES).toBe(TENANT_SCOPED_TABLES);
    const expected = [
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
    for (const table of expected) {
      expect(CORE_TENANT_TABLES).toContain(table);
    }

    const appSettingsCol = TENANT_SCOPED_TABLE_COLS.find(
      (c) => c.table === "app_settings",
    );
    const invitesCol = TENANT_SCOPED_TABLE_COLS.find(
      (c) => c.table === "strut_workspace_invites",
    );
    expect(appSettingsCol?.column).toBe("id");
    expect(invitesCol?.column).toBe("workspace_id");
  });

  test("exports runMigrations and defaultMigrationsFolder", () => {
    expect(typeof runMigrations).toBe("function");
    expect(defaultMigrationsFolder().endsWith("drizzle")).toBe(true);
  });
});

describe("db-kit: battery schemas", () => {
  test("strutJobs defines expected columns and composite queue index", () => {
    const cfg = getTableConfig(strutJobs);
    expect(cfg.name).toBe("strut_jobs");
    const colNames = cfg.columns.map((c) => c.name);
    expect(colNames).toEqual([
      "id",
      "queue",
      "name",
      "payload",
      "status",
      "attempts",
      "max_attempts",
      "run_at",
      "locked_at",
      "locked_by",
      "last_error",
      "cron_key",
      "workspace_id",
      "created_at",
      "updated_at",
    ]);
    const idxNames = cfg.indexes.map((i) => i.config.name);
    expect(idxNames).toContain("strut_jobs_queue_status_run_at_idx");
  });

  test("strutRateLimits defines expected columns and reset_at index", () => {
    const cfg = getTableConfig(strutRateLimits);
    expect(cfg.name).toBe("strut_rate_limits");
    expect(cfg.columns.map((c) => c.name)).toEqual([
      "key",
      "count",
      "reset_at",
      "updated_at",
    ]);
    expect(cfg.indexes.map((i) => i.config.name)).toContain(
      "strut_rate_limits_reset_at_idx",
    );
  });

  test("strutCache defines expected columns and expires_at index", () => {
    const cfg = getTableConfig(strutCache);
    expect(cfg.name).toBe("strut_cache");
    expect(cfg.columns.map((c) => c.name)).toEqual([
      "key",
      "value",
      "expires_at",
      "updated_at",
    ]);
    expect(cfg.indexes.map((i) => i.config.name)).toContain(
      "strut_cache_expires_at_idx",
    );
  });

  test("strutWorkspaceInvites defines expected columns, unique token_hash, and RLS policy", () => {
    const cfg = getTableConfig(strutWorkspaceInvites);
    expect(cfg.name).toBe("strut_workspace_invites");
    expect(cfg.columns.map((c) => c.name)).toEqual([
      "id",
      "workspace_id",
      "email",
      "role_id",
      "token_hash",
      "invited_by",
      "expires_at",
      "accepted_at",
      "created_at",
    ]);
    const tokenIdx = cfg.indexes.find(
      (i) => i.config.name === "strut_workspace_invites_token_hash_uidx",
    );
    expect(tokenIdx?.config.unique).toBe(true);
    expect(cfg.enableRLS).toBe(true);
    expect(cfg.policies.map((p) => p.name)).toContain(
      "strut_workspace_invites_tenant_isolation",
    );
  });
});

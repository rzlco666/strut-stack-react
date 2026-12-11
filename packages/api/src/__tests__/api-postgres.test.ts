import { describe, expect, test } from "bun:test";
import { seedLoginFor } from "@strut/db/seed-data";
import { createApp } from "../app";
import {
  apiExpectMaintenanceBlocksSeedMember,
  apiExpectStandardWriteValidation,
  apiExpectWorkspaceHeaderGuards,
  apiJson,
  extractCookie,
  signInSeed,
  switchWorkspace,
} from "../testing/test-kit";

const runPg =
  process.env.RUN_PG_TESTS === "1" && Boolean(process.env.DATABASE_URL);

function pgApp() {
  return createApp({
    env: {
      NODE_ENV: "test",
      PORT: 3001,
      WEB_ORIGIN: "http://localhost:5173",
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ?? "test-secret-key-at-least-32-chars!!",
      BETTER_AUTH_URL: "http://localhost:3001",
    },
  });
}

describe.skipIf(!runPg)("@strut/api live PostgreSQL 18 integration", () => {
  test("full end-to-end flow against real Drizzle Postgres + Better Auth", async () => {
    const app = pgApp();

    await apiJson(app, "/api/health", { expectStatus: 200 });
    const { data: publicSettings } = await apiJson<{
      allowPublicSignUp: boolean;
    }>(app, "/api/settings/public", { expectStatus: 200 });
    expect(publicSettings.allowPublicSignUp).toBe(true);

    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: { name: "PG Gate", password: "Password123!" },
      expectStatus: 400,
    });

    const { email, password } = seedLoginFor("platformAdmin");
    const { res: signInRes } = await apiJson(app, "/api/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
      expectStatus: 200,
    });
    const cookie = extractCookie(signInRes);
    expect(cookie).toContain("better-auth.session_token=");

    await apiJson(app, "/api/me", { cookie, expectStatus: 200 });

    const listPaths = [
      "/api/records?page=1&pageSize=10",
      "/api/users?page=1&pageSize=10",
      "/api/groups",
      "/api/rbac",
      "/api/workspaces",
      "/api/approvals",
      "/api/webhooks",
      "/api/audit?page=1&pageSize=10",
      "/api/notifications",
      "/api/analytics/overview?range=30d",
    ] as const;
    await Promise.all(
      listPaths.map((path) =>
        apiJson(app, path, { cookie, expectStatus: 200 }),
      ),
    );

    await switchWorkspace(app, cookie, "ws_acme", 200);

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie,
      body: { sessionTtlHours: 1 },
      expectStatus: 200,
    });
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie,
      body: { sessionTtlHours: 168 },
      expectStatus: 200,
    });

    await apiExpectStandardWriteValidation(app, cookie);

    const mtCookie = await signInSeed(app, "multiTenant");
    await switchWorkspace(app, mtCookie, "ws_acme", 200);
    await apiExpectWorkspaceHeaderGuards(app, mtCookie);

    const acmeAdminCookie = await signInSeed(app, "acmeAdmin");
    await apiExpectMaintenanceBlocksSeedMember(
      app,
      acmeAdminCookie,
      "dimasMember",
      { restorePublicSignUp: true },
    );

    const { data: created } = await apiJson<{ id: string; code: string }>(
      app,
      "/api/records",
      {
        method: "POST",
        cookie,
        expectStatus: 201,
        body: {
          title: "PG Integration Record",
          status: "active",
          priority: "high",
          category: "engineering",
          amountCents: 12500,
          ownerName: "Admin",
        },
      },
    );
    expect(created.code).toMatch(/^ACM-\d+$/);

    await apiJson(app, "/api/records/bulk", {
      method: "POST",
      cookie,
      expectStatus: 200,
      body: { ids: [created.id], action: "delete" },
    });
  });

  test("PostgreSQL native RLS enforces default-deny & tenant isolation for strut_app", async () => {
    const { createDb } = await import("@strut/db");
    const { records } = await import("@strut/db/schema");
    const { sql } = await import("drizzle-orm");
    const db = createDb(process.env.DATABASE_URL ?? "");

    await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE strut_app`);
      const emptyRows = await tx.select({ id: records.id }).from(records);
      expect(emptyRows.length).toBe(0);

      await tx.execute(
        sql`SELECT set_config('app.tenant_id', 'ws_acme', true)`,
      );
      const acmeRows = await tx
        .select({ workspaceId: records.workspaceId })
        .from(records);
      expect(acmeRows.length).toBeGreaterThan(0);
      expect(acmeRows.every((r) => r.workspaceId === "ws_acme")).toBe(true);

      let rlsBlocked = false;
      try {
        await tx.insert(records).values({
          id: "rec_rls_test",
          workspaceId: "ws_nova",
          code: "NOV-9999",
          title: "Cross-tenant RLS probe",
          ownerName: "Attacker",
        });
      } catch {
        rlsBlocked = true;
      }
      expect(rlsBlocked).toBe(true);
    });
  });

  test("PostgreSQL native RLS enforces tenant isolation on workspace_navigation & user_navigation_prefs", async () => {
    const { createDb } = await import("@strut/db");
    const { userNavigationPrefs, workspaceNavigation } = await import(
      "@strut/db/schema"
    );
    const { sql } = await import("drizzle-orm");
    const db = createDb(process.env.DATABASE_URL ?? "");

    await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE strut_app`);
      const emptyWs = await tx
        .select({ workspaceId: workspaceNavigation.workspaceId })
        .from(workspaceNavigation);
      expect(emptyWs.length).toBe(0);

      await tx.execute(
        sql`SELECT set_config('app.tenant_id', 'ws_acme', true)`,
      );

      let wsRlsBlocked = false;
      try {
        await tx.insert(workspaceNavigation).values({
          workspaceId: "ws_nova",
          config: { version: 1, sections: [] },
        });
      } catch {
        wsRlsBlocked = true;
      }
      expect(wsRlsBlocked).toBe(true);

      let userRlsBlocked = false;
      try {
        await tx.insert(userNavigationPrefs).values({
          workspaceId: "ws_nova",
          userId: "user_rls_probe",
          override: {},
        });
      } catch {
        userRlsBlocked = true;
      }
      expect(userRlsBlocked).toBe(true);
    });
  });
});

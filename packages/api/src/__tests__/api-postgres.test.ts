import { describe, expect, test } from "bun:test";
import { createApp } from "../app";

const runPg =
  process.env.RUN_PG_TESTS === "1" && Boolean(process.env.DATABASE_URL);

describe.skipIf(!runPg)("@strut/api live PostgreSQL 18 integration", () => {
  test("full end-to-end flow against real Drizzle Postgres + Better Auth", async () => {
    const app = createApp({
      env: {
        NODE_ENV: "test",
        USE_MEMORY_REPO: false,
        PORT: 3001,
        WEB_ORIGIN: "http://localhost:5173",
        DATABASE_URL: process.env.DATABASE_URL ?? "",
        BETTER_AUTH_SECRET:
          process.env.BETTER_AUTH_SECRET ??
          "test-secret-key-at-least-32-chars!!",
        BETTER_AUTH_URL: "http://localhost:3001",
      },
    });

    const health = await app.request("/api/health");
    expect(health.status).toBe(200);

    const pub = await app.request("/api/settings/public");
    expect(pub.status).toBe(200);

    const signIn = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "platform.admin@strut.dev",
        password: "Admin123!",
      }),
    });
    expect(signIn.status).toBe(200);
    const cookie = (signIn.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    expect(cookie).toContain("better-auth.session_token=");

    const me = await app.request("/api/me", { headers: { cookie } });
    expect(me.status).toBe(200);

    const [
      recordsRes,
      usersRes,
      groupsRes,
      rbacRes,
      wsRes,
      approvalsRes,
      webhooksRes,
      auditRes,
      notifsRes,
      analyticsRes,
    ] = await Promise.all([
      app.request("/api/records?page=1&pageSize=10", { headers: { cookie } }),
      app.request("/api/users?page=1&pageSize=10", { headers: { cookie } }),
      app.request("/api/groups", { headers: { cookie } }),
      app.request("/api/rbac", { headers: { cookie } }),
      app.request("/api/workspaces", { headers: { cookie } }),
      app.request("/api/approvals", { headers: { cookie } }),
      app.request("/api/webhooks", { headers: { cookie } }),
      app.request("/api/audit?page=1&pageSize=10", { headers: { cookie } }),
      app.request("/api/notifications", { headers: { cookie } }),
      app.request("/api/analytics/overview?range=30d", {
        headers: { cookie },
      }),
    ]);

    for (const res of [
      recordsRes,
      usersRes,
      groupsRes,
      rbacRes,
      wsRes,
      approvalsRes,
      webhooksRes,
      auditRes,
      notifsRes,
      analyticsRes,
    ]) {
      expect(res.status).toBe(200);
    }

    const createRec = await app.request("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        title: "PG Integration Record",
        status: "active",
        priority: "high",
        category: "engineering",
        amountCents: 12500,
        ownerName: "Admin",
      }),
    });
    expect(createRec.status).toBe(201);
    const created = (await createRec.json()) as { id: string; code: string };
    expect(created.code).toMatch(/^ACM-\d+$/);

    const delRec = await app.request("/api/records/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ ids: [created.id], action: "delete" }),
    });
    expect(delRec.status).toBe(200);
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

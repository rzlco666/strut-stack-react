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
        email: "admin@strut.dev",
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
    expect(created.code).toMatch(/^STR-\d+$/);

    const delRec = await app.request("/api/records/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ ids: [created.id], action: "delete" }),
    });
    expect(delRec.status).toBe(200);
  });
});

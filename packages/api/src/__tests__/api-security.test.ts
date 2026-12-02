import { describe, expect, test } from "bun:test";
import { createApp } from "../app";
import { parseEnv } from "../lib/env";
import { MemoryStore } from "../shared/memory-store";

async function signIn(
  app: ReturnType<typeof createApp>,
  email: string,
  password: string,
) {
  const res = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

describe("@strut/api security hardening", () => {
  test("env rejects wildcard WEB_ORIGIN and short BETTER_AUTH_SECRET", () => {
    const r1 = parseEnv({
      USE_MEMORY_REPO: "false",
      WEB_ORIGIN: "https://*.example.com",
      DATABASE_URL: "postgres://localhost/db",
      BETTER_AUTH_SECRET: "x".repeat(32),
      BETTER_AUTH_URL: "http://localhost:3001",
    });
    expect(r1.ok).toBe(false);
    const r2 = parseEnv({
      USE_MEMORY_REPO: "false",
      DATABASE_URL: "postgres://localhost/db",
      BETTER_AUTH_SECRET: "short",
      BETTER_AUTH_URL: "http://localhost:3001",
    });
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.error.message).toContain("at least 32 characters");
    }
  });

  test("security headers, CSRF sec-fetch-site, and VALIDATION_ERROR format", async () => {
    const app = createApp({ store: new MemoryStore() });
    const cookie = await signIn(app, "platform.admin@strut.dev", "Admin123!");

    const h = await app.request("/api/health");
    expect(h.headers.get("x-content-type-options")).toBe("nosniff");

    const csrf = await app.request("/api/records", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie,
        "sec-fetch-site": "cross-site",
      },
      body: JSON.stringify({}),
    });
    expect(csrf.status).toBe(403);

    const invalid = await app.request("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({}),
    });
    expect(invalid.status).toBe(400);
    const body = (await invalid.json()) as {
      error: { code: string; fieldErrors?: Record<string, string[]> };
    };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fieldErrors).toBeDefined();
  });

  test("delegated *:manage cannot escalate to super_admin or strip *:*", async () => {
    const store = new MemoryStore();
    const app = createApp({ store });
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const roleRes = await app.request("/api/rbac/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify({
        slug: "delegated_mgr",
        name: "Delegated Manager",
        permissions: ["rbac:manage", "users:manage", "settings:manage"],
      }),
    });
    expect(roleRes.status).toBe(201);
    const role = (await roleRes.json()) as { id: string };

    await app.request("/api/users/usr_acme_ops/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify({ roleIds: [role.id] }),
    });

    const mgrCookie = await signIn(
      app,
      "dimas.hartono@acme.local",
      "Member123!",
    );

    const escRole = await app.request("/api/rbac/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: mgrCookie },
      body: JSON.stringify({
        slug: "evil_super",
        name: "Evil Super",
        permissions: ["*:*"],
      }),
    });
    expect(escRole.status).toBe(403);

    const escUser = await app.request("/api/users/usr_platform_admin/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: mgrCookie },
      body: JSON.stringify({ roleIds: ["role_acme_tenant_admin"] }),
    });
    expect(escUser.status).toBe(403);

    const escSettings = await app.request("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: mgrCookie },
      body: JSON.stringify({ defaultSignupRoleId: "role_acme_tenant_admin" }),
    });
    expect(escSettings.status).toBe(403);

    const stripSuper = await app.request(
      "/api/rbac/roles/role_acme_tenant_admin/permissions",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie: adminCookie },
        body: JSON.stringify({ permissions: ["rbac:manage"] }),
      },
    );
    expect(stripSuper.status).toBe(400);
  });

  test("GET /api/webhooks masks secret; password reset revokes sessions", async () => {
    const app = createApp({ store: new MemoryStore() });
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const listRes = await app.request("/api/webhooks", {
      headers: { cookie: adminCookie },
    });
    const list = (await listRes.json()) as { secret: string }[];
    expect(list[0]?.secret).toContain("••••");

    const rotRes = await app.request("/api/webhooks/wh_acme_01/rotate-secret", {
      method: "POST",
      headers: { cookie: adminCookie },
    });
    const rotated = (await rotRes.json()) as { secret: string };
    expect(rotated.secret).not.toContain("••••");

    const memberCookie = await signIn(
      app,
      "dimas.hartono@acme.local",
      "Member123!",
    );
    await app.request("/api/users/usr_acme_ops/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify({ newPassword: "NewPassword123!" }),
    });
    const afterReset = await app.request("/api/me", {
      headers: { cookie: memberCookie },
    });
    expect(afterReset.status).toBe(401);
  });
});

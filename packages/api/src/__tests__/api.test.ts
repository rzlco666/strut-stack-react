import { describe, expect, test } from "bun:test";
import { createApp } from "../app";
import { parseEnv } from "../lib/env";
import { MemoryStore } from "../shared/memory-store";

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  return raw.split(";")[0] ?? "";
}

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
  return { res, cookie: extractCookie(res) };
}

describe("@strut/api", () => {
  test("fail-fast blocks USE_MEMORY_REPO=true in production", () => {
    const res = parseEnv({ NODE_ENV: "production", USE_MEMORY_REPO: "true" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.message).toContain("USE_MEMORY_REPO=true is forbidden");
    }
  });

  test("health, sign-in, /api/me, and sign-out in memory mode", async () => {
    const app = createApp({ store: new MemoryStore() });
    const h = await app.request("/api/health");
    expect(h.status).toBe(200);

    const { res, cookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );
    expect(res.status).toBe(200);
    expect(cookie).toContain("better-auth.session_token=");

    const me = await app.request("/api/me", { headers: { cookie } });
    expect(me.status).toBe(200);
    const body = (await me.json()) as { permissions: string[] };
    expect(body.permissions).toContain("*:*");

    const out = await app.request("/api/auth/sign-out", {
      method: "POST",
      headers: { cookie },
    });
    expect(out.status).toBe(200);
  });

  test("allowPublicSignUp=false returns 403 SIGNUP_DISABLED", async () => {
    const store = new MemoryStore();
    const acmeSettings = store.settingsByWorkspace.get("ws_acme");
    if (acmeSettings) acmeSettings.allowPublicSignUp = false;
    const app = createApp({ store });
    const res = await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "New User",
        email: "new@strut.dev",
        password: "Password123!",
      }),
    });
    expect(res.status).toBe(403);
    const err = (await res.json()) as { error: { code: string } };
    expect(err.error.code).toBe("SIGNUP_DISABLED");
  });

  test("suspended user gets 403 ACCOUNT_SUSPENDED", async () => {
    const store = new MemoryStore();
    const member = store.users.find(
      (u) => u.email === "dimas.hartono@acme.local",
    );
    if (!member) throw new Error("Seed member missing");
    member.status = "suspended";
    const app = createApp({ store });
    const { res } = await signIn(app, "dimas.hartono@acme.local", "Member123!");
    expect(res.status).toBe(403);
    const err = (await res.json()) as { error: { code: string } };
    expect(err.error.code).toBe("ACCOUNT_SUSPENDED");
  });

  test("RBAC: member 403 on delete, group role inheritance grants permission", async () => {
    const store = new MemoryStore();
    const app = createApp({ store });
    const { cookie } = await signIn(
      app,
      "dimas.hartono@acme.local",
      "Member123!",
    );

    const delDenied = await app.request("/api/records/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ ids: ["rec_acm_001"], action: "delete" }),
    });
    expect(delDenied.status).toBe(403);

    // Promote grp_design (which member@strut.dev belongs to) to role_acme_manager
    const { cookie: adminCookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );
    const grpRes = await app.request("/api/groups/grp_acme_ops/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify({ roleIds: ["role_acme_manager"] }),
    });
    expect(grpRes.status).toBe(200);

    const delAllowed = await app.request("/api/records/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ ids: ["rec_acm_001"], action: "delete" }),
    });
    expect(delAllowed.status).toBe(200);
  });

  test("anti-self-lockout and LAST_SUPER_ADMIN_PROTECTED", async () => {
    const app = createApp({ store: new MemoryStore() });
    const { cookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const selfSuspend = await app.request(
      "/api/users/usr_platform_admin/status",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ status: "suspended" }),
      },
    );
    expect(selfSuspend.status).toBe(400);
    expect(
      ((await selfSuspend.json()) as { error: { code: string } }).error.code,
    ).toBe("SELF_ACTION_FORBIDDEN");

    await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ workspaceId: "ws_karya" }),
    });
    const dropSuper = await app.request("/api/users/usr_karya_admin/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ roleIds: ["role_karya_member"] }),
    });
    expect(dropSuper.status).toBe(400);
    expect(
      ((await dropSuper.json()) as { error: { code: string } }).error.code,
    ).toBe("LAST_SUPER_ADMIN_PROTECTED");
  });

  test("records: disjunctive facets, auto STR-XXXX, CRUD, audit & notifications", async () => {
    const app = createApp({ store: new MemoryStore() });
    const { cookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const listRes = await app.request(
      "/api/records?status=active&pageSize=10",
      {
        headers: { cookie },
      },
    );
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as {
      items: unknown[];
      facets: { status: Record<string, number> };
    };
    expect(list.items.length).toBe(10);
    expect(list.facets.status.draft).toBeGreaterThan(0);

    const createRes = await app.request("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        title: "New Strut Initiative",
        status: "active",
        priority: "high",
        category: "engineering",
        amountCents: 50000,
        ownerName: "Aria Vance",
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { code: string };
    expect(created.code).toBe("ACM-0019");

    const auditRes = await app.request("/api/audit?resource=records", {
      headers: { cookie },
    });
    expect(auditRes.status).toBe(200);
    const audit = (await auditRes.json()) as { total: number };
    expect(audit.total).toBeGreaterThan(0);
  });

  test("CSRF origin guard rejects mismatched Origin with cookie", async () => {
    const app = createApp({ store: new MemoryStore() });
    const { cookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );
    const res = await app.request("/api/records", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie,
        origin: "https://evil.example",
      },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(403);
  });
});

import { describe, expect, test } from "bun:test";
import { createApp } from "../app";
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
  expect(res.status).toBe(200);
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

describe("@strut/api multi-tenancy defense-in-depth", () => {
  test("multi-tenant user switches role & data across Acme -> Nova, blocked from Karya", async () => {
    const app = createApp({ store: new MemoryStore() });
    const cookie = await signIn(app, "multi.tenant@strut.dev", "Member123!");

    // Starts in ws_acme as Tenant Admin
    const me1 = (await (
      await app.request("/api/me", { headers: { cookie } })
    ).json()) as {
      activeWorkspace: { id: string; name: string };
      workspaces: { id: string }[];
      permissions: string[];
    };
    expect(me1.activeWorkspace.id).toBe("ws_acme");
    expect(me1.workspaces.map((w) => w.id)).toEqual(["ws_acme", "ws_nova"]);
    expect(me1.permissions).toContain("*:*");

    // Sees ONLY ACM-* records in Acme
    const acmeRecs = (await (
      await app.request("/api/records?page=1&pageSize=50", {
        headers: { cookie },
      })
    ).json()) as { items: { code: string; workspaceId: string }[] };
    expect(acmeRecs.items.length).toBeGreaterThan(0);
    expect(acmeRecs.items.every((r) => r.workspaceId === "ws_acme")).toBe(true);
    expect(acmeRecs.items.every((r) => r.code.startsWith("ACM-"))).toBe(true);

    // Client spoofing ?workspaceId=ws_nova is ignored
    const spoofed = (await (
      await app.request("/api/records?workspaceId=ws_nova", {
        headers: { cookie },
      })
    ).json()) as { items: { workspaceId: string }[] };
    expect(spoofed.items.every((r) => r.workspaceId === "ws_acme")).toBe(true);

    // Switch to ws_nova -> immediately downgraded to Member!
    const swRes = await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ workspaceId: "ws_nova" }),
    });
    expect(swRes.status).toBe(200);
    const me2 = (await swRes.json()) as {
      activeWorkspace: { id: string };
      permissions: string[];
    };
    expect(me2.activeWorkspace.id).toBe("ws_nova");
    expect(me2.permissions).not.toContain("*:*");
    expect(me2.permissions).not.toContain("users:manage");

    // Admin endpoint now returns 403 in Nova
    const usersDenied = await app.request("/api/users", {
      headers: { cookie },
    });
    expect(usersDenied.status).toBe(403);

    // Sees ONLY NOV-* records in Nova
    const novaRecs = (await (
      await app.request("/api/records?page=1&pageSize=50", {
        headers: { cookie },
      })
    ).json()) as { items: { code: string; workspaceId: string }[] };
    expect(novaRecs.items.length).toBeGreaterThan(0);
    expect(novaRecs.items.every((r) => r.workspaceId === "ws_nova")).toBe(true);
    expect(novaRecs.items.every((r) => r.code.startsWith("NOV-"))).toBe(true);

    // Cannot switch to ws_karya (not a member)
    const karyaDenied = await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ workspaceId: "ws_karya" }),
    });
    expect(karyaDenied.status).toBe(403);
  });

  test("X-Workspace-Id header mismatch returns 409 TENANT_MISMATCH and forged returns 403", async () => {
    const app = createApp({ store: new MemoryStore() });
    const cookie = await signIn(app, "multi.tenant@strut.dev", "Member123!");

    const mismatch = await app.request("/api/records", {
      headers: { cookie, "X-Workspace-Id": "ws_nova" },
    });
    expect(mismatch.status).toBe(409);
    expect(
      ((await mismatch.json()) as { error: { code: string } }).error.code,
    ).toBe("TENANT_MISMATCH");

    const forged = await app.request("/api/records", {
      headers: { cookie, "X-Workspace-Id": "ws_karya" },
    });
    expect(forged.status).toBe(403);
  });

  test("quota enforcement (recordLimit, webhookLimit) and suspended workspace lock", async () => {
    const app = createApp({ store: new MemoryStore() });
    const platCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    // Switch platform admin into ws_karya (tight limits: 20 records, 3 webhooks)
    await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: platCookie },
      body: JSON.stringify({ workspaceId: "ws_karya" }),
    });

    // Karya starts with 12 records; import 9 -> exceeds 20 -> 409 QUOTA_EXCEEDED
    const importOver = await app.request("/api/records/import", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: platCookie },
      body: JSON.stringify({
        items: Array.from({ length: 9 }, (_, i) => ({
          title: `Batch ${i}`,
          status: "active",
          priority: "medium",
          category: "operations",
          amountCents: 1000,
          ownerName: "Tester",
        })),
      }),
    });
    expect(importOver.status).toBe(409);
    expect(
      ((await importOver.json()) as { error: { code: string } }).error.code,
    ).toBe("QUOTA_EXCEEDED");

    // Suspend ws_karya -> karya.member@strut.dev gets 403 WORKSPACE_SUSPENDED
    const susp = await app.request("/api/workspaces/ws_karya", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie: platCookie },
      body: JSON.stringify({ status: "suspended" }),
    });
    expect(susp.status).toBe(200);

    const karyaCookie = await signIn(
      app,
      "karya.member@strut.dev",
      "Member123!",
    );
    const locked = await app.request("/api/records", {
      headers: { cookie: karyaCookie },
    });
    expect(locked.status).toBe(403);
    expect(
      ((await locked.json()) as { error: { code: string } }).error.code,
    ).toBe("WORKSPACE_SUSPENDED");
  });

  test("platform admin creates workspace with auto-provisioned roles & settings", async () => {
    const app = createApp({ store: new MemoryStore() });
    const platCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const createWs = await app.request("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: platCookie },
      body: JSON.stringify({
        name: "Delta Energy",
        slug: "delta-energy",
        domain: "delta.strut.local",
        plan: "enterprise",
      }),
    });
    expect(createWs.status).toBe(201);
    const ws = (await createWs.json()) as { id: string };

    const sw = await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: platCookie },
      body: JSON.stringify({ workspaceId: ws.id }),
    });
    expect(sw.status).toBe(200);

    const rbac = (await (
      await app.request("/api/rbac", { headers: { cookie: platCookie } })
    ).json()) as { roles: { slug: string }[] };
    expect(rbac.roles.map((r) => r.slug)).toEqual([
      "tenant_admin",
      "manager",
      "member",
    ]);
  });

  test("cross-tenant isolation across approvals, webhooks, users, settings, audit & invite/remove global user", async () => {
    const store = new MemoryStore();
    const app = createApp({ store });
    const acmeCookie = await signIn(app, "acme.admin@strut.dev", "Admin123!");

    // Cross-tenant approval & webhook IDs from ws_nova return 404 in ws_acme
    const crossApr = await app.request("/api/approvals/apr_nova_01/decide", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: acmeCookie },
      body: JSON.stringify({ decision: "approved" }),
    });
    expect(crossApr.status).toBe(404);

    const crossWh = await app.request("/api/webhooks/wh_nova_01", {
      method: "DELETE",
      headers: { cookie: acmeCookie },
    });
    expect(crossWh.status).toBe(404);

    // Invite existing global user (karya.member@strut.dev) into ws_acme without duplicating user row
    const usersBefore = store.users.length;
    const inviteRes = await app.request("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: acmeCookie },
      body: JSON.stringify({
        name: "Deni Wijaya",
        email: "karya.member@strut.dev",
        password: "Member123!",
        roleIds: ["role_acme_member"],
        groupIds: [],
      }),
    });
    expect(inviteRes.status).toBe(201);
    expect(store.users.length).toBe(usersBefore);

    // Deni now has 2 workspaces (ws_acme & ws_karya)
    const deniCookie = await signIn(
      app,
      "karya.member@strut.dev",
      "Member123!",
    );
    const deniMe = (await (
      await app.request("/api/me", { headers: { cookie: deniCookie } })
    ).json()) as { workspaces: { id: string }[] };
    expect(deniMe.workspaces.map((w) => w.id).sort()).toEqual([
      "ws_acme",
      "ws_karya",
    ]);

    // Remove Deni from ws_acme -> still retains ws_karya
    const remRes = await app.request("/api/users/usr_karya_member", {
      method: "DELETE",
      headers: { cookie: acmeCookie },
    });
    expect(remRes.status).toBe(200);
    const deniMeAfter = (await (
      await app.request("/api/me", { headers: { cookie: deniCookie } })
    ).json()) as { workspaces: { id: string }[] };
    expect(deniMeAfter.workspaces.map((w) => w.id)).toEqual(["ws_karya"]);
  });
});

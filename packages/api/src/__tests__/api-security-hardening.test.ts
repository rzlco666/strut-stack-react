import { describe, expect, it } from "bun:test";
import { isPublicIp, isSafeWebhookUrl, UpdateWebhookSchema } from "@strut/core";
import { renderApiDrizzleRepo } from "../../../../scripts/gen-crud/templates-api-drizzle";
import { createApp } from "../app";
import { postSafeWebhook } from "../lib/safe-https";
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

describe("Security Hardening Regressions", () => {
  it("blocks privilege escalation in GroupsService setMembers, setRoles, and remove", async () => {
    const app = createApp({ store: new MemoryStore() });
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const rolesRes = await app.request("/api/rbac", {
      headers: { Cookie: adminCookie },
    });
    expect(rolesRes.status).toBe(200);
    const rolesBody = (await rolesRes.json()) as {
      roles: Array<{ id: string; slug: string; permissions: string[] }>;
    };
    const superAdminRole = rolesBody.roles.find((r) =>
      r.permissions.includes("*:*"),
    );
    expect(superAdminRole).toBeDefined();

    const delRoleRes = await app.request("/api/rbac/roles", {
      method: "POST",
      headers: { Cookie: adminCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: "groups_mgr",
        name: "Delegated Group Manager",
        permissions: ["groups:read", "groups:manage"],
      }),
    });
    expect(delRoleRes.status).toBe(201);
    const delRole = (await delRoleRes.json()) as { id: string };

    const usersRes = await app.request("/api/users", {
      headers: { Cookie: adminCookie },
    });
    const usersBody = (await usersRes.json()) as {
      items: Array<{ id: string; email: string }>;
    };
    const memberUser = usersBody.items.find(
      (u) => u.email === "dimas.hartono@acme.local",
    );
    expect(memberUser).toBeDefined();

    if (memberUser) {
      await app.request(`/api/users/${memberUser.id}/roles`, {
        method: "PUT",
        headers: { Cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ roleIds: [delRole.id] }),
      });
    }
    const delegatedCookie = await signIn(
      app,
      "dimas.hartono@acme.local",
      "Member123!",
    );

    const privGrpRes = await app.request("/api/groups", {
      method: "POST",
      headers: { Cookie: adminCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "PrivGroup", description: "test" }),
    });
    expect(privGrpRes.status).toBe(201);
    const privGrp = (await privGrpRes.json()) as { id: string };

    if (superAdminRole) {
      await app.request(`/api/groups/${privGrp.id}/roles`, {
        method: "PUT",
        headers: { Cookie: adminCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ roleIds: [superAdminRole.id] }),
      });
    }

    const lowGrpRes = await app.request("/api/groups", {
      method: "POST",
      headers: { Cookie: delegatedCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "LowGroup", description: "test" }),
    });
    expect(lowGrpRes.status).toBe(201);
    const lowGrp = (await lowGrpRes.json()) as { id: string };

    const memPut = await app.request(`/api/groups/${privGrp.id}/members`, {
      method: "PUT",
      headers: { Cookie: delegatedCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: [memberUser?.id ?? ""] }),
    });
    expect(memPut.status).toBe(403);

    const rolePut = await app.request(`/api/groups/${privGrp.id}/roles`, {
      method: "PUT",
      headers: { Cookie: delegatedCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ roleIds: [] }),
    });
    expect(rolePut.status).toBe(403);

    const delRes = await app.request(`/api/groups/${privGrp.id}`, {
      method: "DELETE",
      headers: { Cookie: delegatedCookie },
    });
    expect(delRes.status).toBe(403);

    const okMem = await app.request(`/api/groups/${lowGrp.id}/members`, {
      method: "PUT",
      headers: { Cookie: delegatedCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: [memberUser?.id ?? ""] }),
    });
    expect(okMem.status).toBe(200);

    const okDel = await app.request(`/api/groups/${lowGrp.id}`, {
      method: "DELETE",
      headers: { Cookie: delegatedCookie },
    });
    expect(okDel.status).toBe(200);
  });

  it("rejects IPv4-mapped IPv6, CGNAT, credentials, and localhost variants in isSafeWebhookUrl", () => {
    const blocked = [
      "https://[::ffff:127.0.0.1]/",
      "https://[::ffff:169.254.169.254]/",
      "https://[::]/",
      "https://[64:ff9b::127.0.0.1]/",
      "https://100.64.0.1/",
      "https://user:pass@hooks.example.com/",
      "https://foo.localhost/",
      "https://localhost./",
    ];
    for (const url of blocked) {
      expect(isSafeWebhookUrl(url)).toBe(false);
    }
    expect(isSafeWebhookUrl("https://hooks.example.com/events")).toBe(true);
    expect(isPublicIp("8.8.8.8")).toBe(true);
    expect(isPublicIp("::ffff:127.0.0.1")).toBe(false);
  });

  it("blocks DNS rebinding to private/loopback IPs in postSafeWebhook", async () => {
    const res = await postSafeWebhook(
      "https://rebind.example.com/hook",
      { "content-type": "application/json" },
      "{}",
      {
        lookup: async () => [{ address: "127.0.0.1", family: 4 }],
      },
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.type).toBe("VALIDATION_ERROR");
    }
  });

  it("strips workspaceId from UpdateWebhookSchema", () => {
    const parsed = UpdateWebhookSchema.parse({
      name: "Updated",
      workspaceId: "ws_other",
    });
    expect("workspaceId" in parsed).toBe(false);
  });

  it("emits escapeLike, facet workspaceId, sequential tx, and whitelisted update in gen-crud Drizzle template", () => {
    const code = renderApiDrizzleRepo({
      slug: "invoices",
      fields: [
        { name: "title", type: "string" },
        {
          name: "status",
          type: "enum",
          enumValues: ["draft", "paid"],
        },
      ],
    });
    expect(code).toContain("escapeLike(");
    expect(code).toContain("facetWhere");
    expect(code).not.toContain("Promise.all(");
    expect(code).not.toContain(".set({ ...input");
  });
});

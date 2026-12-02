import { describe, expect, test } from "bun:test";
import { createApp } from "../app";
import { MemoryStore } from "../shared/memory-store";

function extractCookie(res: Response): string {
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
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

describe("@strut/api admin & edge cases", () => {
  test("GET /api/auth/me and sign-up assigns defaultSignupRoleId", async () => {
    const store = new MemoryStore();
    const app = createApp({ store });

    const signUp = await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Jane Doe",
        email: "jane@strut.dev",
        password: "Password123!",
      }),
    });
    expect(signUp.status).toBe(201);
    const cookie = extractCookie(signUp);

    const me = await app.request("/api/auth/me", { headers: { cookie } });
    expect(me.status).toBe(200);
    const body = (await me.json()) as { roles: { slug: string }[] };
    expect(body.roles.some((r) => r.slug === "member")).toBe(true);
  });

  test("RBAC protects super_admin from delete and permission stripping", async () => {
    const app = createApp({ store: new MemoryStore() });
    const { cookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const del = await app.request("/api/rbac/roles/role_acme_tenant_admin", {
      method: "DELETE",
      headers: { cookie },
    });
    expect(del.status).toBe(400);
    expect(((await del.json()) as { error: { code: string } }).error.code).toBe(
      "SYSTEM_ROLE_PROTECTED",
    );

    const strip = await app.request(
      "/api/rbac/roles/role_acme_tenant_admin/permissions",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ permissions: ["records:read"] }),
      },
    );
    expect(strip.status).toBe(400);
    expect(
      ((await strip.json()) as { error: { code: string } }).error.code,
    ).toBe("SYSTEM_ROLE_PROTECTED");
  });

  test("notifications & settings public/private endpoints work", async () => {
    const app = createApp({ store: new MemoryStore() });
    const pub = await app.request("/api/settings/public");
    expect(pub.status).toBe(200);

    const { cookie } = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );
    const patch = await app.request("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ appName: "Strut Enterprise" }),
    });
    expect(patch.status).toBe(200);

    const notifs = await app.request("/api/notifications", {
      headers: { cookie },
    });
    expect(notifs.status).toBe(200);
    const readAll = await app.request("/api/notifications/read-all", {
      method: "POST",
      headers: { cookie },
    });
    expect(readAll.status).toBe(200);
  });
});

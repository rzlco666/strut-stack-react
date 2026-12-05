import { describe, expect, test } from "bun:test";
import type { NavigationBundle, WorkspaceNavConfig } from "@strut/core";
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

const VALID_WS_CONFIG: WorkspaceNavConfig = {
  version: 1,
  sections: [
    {
      id: "sec_main",
      label: "Main",
      items: [
        {
          kind: "builtin",
          id: "nav_dashboard",
          label: "Home",
          icon: "house",
        },
        {
          kind: "link",
          id: "link_docs",
          label: "Docs",
          to: "/dashboard/records",
          icon: "book",
        },
      ],
    },
  ],
};

describe("@strut/api navigation module", () => {
  test("RBAC: member gets 403 on workspace mutations, 200 on personal", async () => {
    const app = createApp({ store: new MemoryStore() });
    const memberCookie = await signIn(
      app,
      "multi.tenant@strut.dev",
      "Member123!",
    );
    await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: memberCookie },
      body: JSON.stringify({ workspaceId: "ws_nova" }),
    });
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const getRes = await app.request("/api/navigation", {
      headers: { cookie: memberCookie },
    });
    expect(getRes.status).toBe(200);
    const initial = (await getRes.json()) as NavigationBundle;
    expect(initial.workspaceConfig).toEqual({ version: 1, sections: [] });
    expect(initial.personalOverride).toBeNull();

    // Member blocked from workspace PUT & DELETE
    const putWsMember = await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: memberCookie },
      body: JSON.stringify(VALID_WS_CONFIG),
    });
    expect(putWsMember.status).toBe(403);

    const delWsMember = await app.request("/api/navigation/workspace", {
      method: "DELETE",
      headers: { cookie: memberCookie },
    });
    expect(delWsMember.status).toBe(403);

    // Admin allowed on workspace PUT
    const putWsAdmin = await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify(VALID_WS_CONFIG),
    });
    expect(putWsAdmin.status).toBe(200);

    // Member allowed on personal PUT & DELETE
    const putPersonal = await app.request("/api/navigation/personal", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: memberCookie },
      body: JSON.stringify({ pinnedIds: ["nav_dashboard"] }),
    });
    expect(putPersonal.status).toBe(200);

    const delPersonal = await app.request("/api/navigation/personal", {
      method: "DELETE",
      headers: { cookie: memberCookie },
    });
    expect(delPersonal.status).toBe(200);
  });

  test("tenant isolation & user isolation", async () => {
    const app = createApp({ store: new MemoryStore() });
    const multiCookie = await signIn(
      app,
      "multi.tenant@strut.dev",
      "Member123!",
    );
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    // Save workspace nav in ws_acme
    const saveAcme = await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: multiCookie },
      body: JSON.stringify(VALID_WS_CONFIG),
    });
    expect(saveAcme.status).toBe(200);

    // Save personal pref for multi.tenant in ws_acme
    await app.request("/api/navigation/personal", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: multiCookie },
      body: JSON.stringify({ pinnedIds: ["nav_dashboard"] }),
    });

    // User isolation: platform.admin@strut.dev in ws_acme sees workspace config but NOT multi.tenant's personal override
    const adminBundle = (await (
      await app.request("/api/navigation", {
        headers: { cookie: adminCookie },
      })
    ).json()) as NavigationBundle;
    expect(adminBundle.workspaceConfig.sections[0]?.id).toBe("sec_main");
    expect(adminBundle.personalOverride).toBeNull();

    // Switch multi.tenant to ws_nova -> workspace & personal must be null
    const swRes = await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: multiCookie },
      body: JSON.stringify({ workspaceId: "ws_nova" }),
    });
    expect(swRes.status).toBe(200);

    const novaBundle = (await (
      await app.request("/api/navigation", {
        headers: { cookie: multiCookie },
      })
    ).json()) as NavigationBundle;
    expect(novaBundle.workspaceConfig).toEqual({ version: 1, sections: [] });
    expect(novaBundle.personalOverride).toBeNull();
  });

  test("audit log records workspace navigation update and reset", async () => {
    const app = createApp({ store: new MemoryStore() });
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify(VALID_WS_CONFIG),
    });
    await app.request("/api/navigation/workspace", {
      method: "DELETE",
      headers: { cookie: adminCookie },
    });

    const auditRes = await app.request("/api/audit?page=1&pageSize=20", {
      headers: { cookie: adminCookie },
    });
    expect(auditRes.status).toBe(200);
    const audit = (await auditRes.json()) as {
      items: { action: string; resource: string }[];
    };
    const actions = audit.items.map((i) => i.action);
    expect(actions).toContain("navigation.workspace.update");
    expect(actions).toContain("navigation.workspace.reset");
  });

  test("validation rejects XSS external URL, unsafe internal path, and nested folders", async () => {
    const app = createApp({ store: new MemoryStore() });
    const adminCookie = await signIn(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );

    const xssExternal = {
      version: 1,
      sections: [
        {
          id: "sec_1",
          label: "Main",
          items: [
            {
              kind: "external",
              id: "ext_xss",
              label: "Bad",
              href: "javascript:alert(1)",
            },
          ],
        },
      ],
    };
    const r1 = await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify(xssExternal),
    });
    expect(r1.status).toBe(400);

    const unsafeInternal = {
      version: 1,
      sections: [
        {
          id: "sec_1",
          label: "Main",
          items: [
            {
              kind: "link",
              id: "lnk_bad",
              label: "Bad",
              to: "//evil.example.com",
            },
          ],
        },
      ],
    };
    const r2 = await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify(unsafeInternal),
    });
    expect(r2.status).toBe(400);

    const nestedFolder = {
      version: 1,
      sections: [
        {
          id: "sec_1",
          label: "Main",
          items: [
            {
              kind: "folder",
              id: "fld_outer",
              label: "Outer",
              children: [
                {
                  kind: "folder",
                  id: "fld_inner",
                  label: "Inner",
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    };
    const r3 = await app.request("/api/navigation/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify(nestedFolder),
    });
    expect(r3.status).toBe(400);
  });
});

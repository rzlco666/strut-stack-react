import { beforeEach, describe, expect, test } from "bun:test";
import type { NavigationBundle } from "@strut/core";
import { withSystemDb } from "@strut/db";
import { appSettings, notifications, workspaces } from "@strut/db/schema";
import { eq } from "drizzle-orm";
import {
  signWebhookHmacSha256,
  stableWebhookJsonBody,
} from "../../lib/safe-https";
import { loadUserMaxMinPasswordLength } from "../../lib/workspace-security-policy";
import {
  apiExpectCalls,
  apiExpectEmptyPageKeepsTotal,
  apiExpectKaryaLastAdminGuard,
  apiExpectLikeSearchMetacharacters,
  apiExpectMaintenanceBlocksSeedMember,
  apiExpectStandardWriteValidation,
  apiExpectWorkspaceHeaderGuards,
  apiJson,
  extractCookie,
  HEAVY_PG_HTTP_MS,
  KARYA_LAST_ADMIN_GUARD_SCENARIOS,
  MAINTENANCE_MEMBER_BLOCKED_CALLS,
  prepareKaryaGroupOnlyAdmin,
  reactivateSeedWorkspaces,
  readLatestSessionExpiresAt,
  resetAcmeOpsGroupRoles,
  resetPublicSignupPolicySeed,
  seedAcmeRecordDates,
  signIn,
  signInAdminWorkspace,
  signInExpect,
  signInSeed,
  signInSeedCredentials,
  switchWorkspace,
  TEST_VALID_WORKSPACE_NAV,
  testAcmeRecordBody,
  testApp,
  testDb,
  withTestApp,
  withWorkspaceMaintenanceEnabled,
} from "../../testing/test-kit";

describe("@strut/api admin, navigation & edge cases", () => {
  test("GET /api/auth/me and sign-up assigns defaultSignupRoleId", async () => {
    const app = testApp();
    const email = `jane.${crypto.randomUUID().slice(0, 8)}@strut.dev`;
    const { res: signUpRes } = await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: { name: "Jane Doe", email, password: "Password123!" },
      expectStatusIn: [200, 201],
    });
    const cookie = extractCookie(signUpRes);

    const { data: body } = await apiJson<{ roles: { slug: string }[] }>(
      app,
      "/api/auth/me",
      { cookie, expectStatus: 200 },
    );
    expect(body.roles.some((r) => r.slug === "member")).toBe(true);
  });

  test("list routes reject invalid queries and PATCH rejects empty body", async () => {
    const app = testApp();
    const { res: health } = await apiJson(app, "/api/health");
    expect(health.headers.get("x-content-type-options")).toBe("nosniff");
    const cookie = await signInAdminWorkspace(app, "ws_acme");
    await apiExpectStandardWriteValidation(app, cookie);
  });

  test("GET /api/users past last page still returns total", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_acme");
    await apiExpectEmptyPageKeepsTotal(
      app,
      cookie,
      "/api/users?page=1&pageSize=5",
      "/api/users?page=9999&pageSize=5",
    );
  });

  test("users and records search escape LIKE metacharacters", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_acme");
    await apiExpectLikeSearchMetacharacters(app, cookie);
  });

  test("POST /api/workspaces rejects body without domain", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "platformAdmin");
    await apiJson(app, "/api/workspaces", {
      method: "POST",
      cookie,
      expectStatus: 400,
      body: {
        name: "No domain workspace",
        slug: `no-domain-${crypto.randomUUID().slice(0, 6)}`,
        region: "us-east-1",
      },
    });
  });

  test("notifications & settings public/private endpoints work", async () => {
    const app = testApp();
    await apiJson(app, "/api/settings/public", { expectStatus: 200 });

    const { cookie } = await signInSeedCredentials(app, "platformAdmin");
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie,
      body: { appName: "Strut Enterprise" },
      expectStatus: 200,
    });

    await apiJson(app, "/api/notifications", { cookie, expectStatus: 200 });
    const { data: pagedBody } = await apiJson<{
      items: unknown[];
      total: number;
    }>(app, "/api/notifications?page=1&pageSize=1", {
      cookie,
      expectStatus: 200,
    });
    expect(pagedBody.total).toBeGreaterThanOrEqual(pagedBody.items.length);
    if (pagedBody.total > 1) {
      expect(pagedBody.items).toHaveLength(1);
    }
    const { data: emptyBody } = await apiJson<{
      items: unknown[];
      total: number;
      unreadCount: number;
    }>(app, "/api/notifications?page=9999&pageSize=1", {
      cookie,
      expectStatus: 200,
    });
    expect(emptyBody.items.length).toBe(0);
    expect(emptyBody.total).toBe(pagedBody.total);
    expect(emptyBody.unreadCount).toBeGreaterThanOrEqual(0);
    await apiJson(app, "/api/notifications/read-all", {
      method: "POST",
      cookie,
      expectStatus: 200,
    });
    const { data: beforeClear } = await apiJson<{ total: number }>(
      app,
      "/api/notifications",
      { cookie },
    );
    await apiJson(app, "/api/notifications/read", {
      method: "DELETE",
      cookie,
      expectStatus: 200,
    });
    if (beforeClear.total > 0) {
      const { data: afterClear } = await apiJson<{ total: number }>(
        app,
        "/api/notifications",
        { cookie },
      );
      expect(afterClear.total).toBeLessThan(beforeClear.total);
    }
  });

  test("maintenance mode blocks members and managers without settings:manage", async () => {
    const app = testApp();
    const adminCookie = await signInSeed(app, "acmeAdmin");
    await withWorkspaceMaintenanceEnabled(
      app,
      adminCookie,
      async () => {
        const { cookie: memberCookie } = await signInSeedCredentials(
          app,
          "dimasMember",
        );
        await apiExpectCalls(
          app,
          memberCookie,
          MAINTENANCE_MEMBER_BLOCKED_CALLS,
        );
        await apiJson(app, "/api/records", {
          cookie: adminCookie,
          expectStatus: 200,
        });
      },
      { restorePublicSignUp: true },
    );

    const platCookie = await signInAdminWorkspace(app, "ws_nova");
    await apiExpectMaintenanceBlocksSeedMember(app, platCookie, "novaManager");
  });

  test("RBAC: member gets 403 on workspace mutations, 200 on personal", async () => {
    const app = testApp();
    const memberCookie = await signInSeed(app, "multiTenant");
    await switchWorkspace(app, memberCookie, "ws_nova");
    const adminCookie = await signInSeed(app, "platformAdmin");

    const { data: initial } = await apiJson<NavigationBundle>(
      app,
      "/api/navigation",
      { cookie: memberCookie, expectStatus: 200 },
    );
    expect(initial.workspaceConfig).toEqual({ version: 1, sections: [] });
    expect(initial.personalOverride).toBeNull();

    await apiExpectCalls(app, memberCookie, [
      {
        path: "/api/navigation/workspace",
        method: "PUT",
        body: TEST_VALID_WORKSPACE_NAV,
        expectStatus: 403,
      },
      {
        path: "/api/navigation/workspace",
        method: "DELETE",
        expectStatus: 403,
      },
    ]);
    await apiJson(app, "/api/navigation/workspace", {
      method: "PUT",
      cookie: adminCookie,
      body: TEST_VALID_WORKSPACE_NAV,
      expectStatus: 200,
    });
    await apiExpectCalls(app, memberCookie, [
      {
        path: "/api/navigation/personal",
        method: "PUT",
        body: { pinnedIds: ["nav_dashboard"] },
        expectStatus: 200,
      },
      { path: "/api/navigation/personal", method: "DELETE", expectStatus: 200 },
    ]);
  });

  test("tenant isolation & user isolation", async () => {
    const app = testApp();
    const multiCookie = await signInSeed(app, "multiTenant");
    const adminCookie = await signInSeed(app, "platformAdmin");

    await apiJson(app, "/api/navigation/workspace", {
      method: "PUT",
      cookie: multiCookie,
      body: TEST_VALID_WORKSPACE_NAV,
      expectStatus: 200,
    });
    await apiJson(app, "/api/navigation/personal", {
      method: "PUT",
      cookie: multiCookie,
      body: { pinnedIds: ["nav_dashboard"] },
    });

    await switchWorkspace(app, adminCookie, "ws_acme", 200);

    const { data: adminBundle } = await apiJson<NavigationBundle>(
      app,
      "/api/navigation",
      { cookie: adminCookie },
    );
    expect(adminBundle.workspaceConfig.sections[0]?.id).toBe("sec_main");
    expect(adminBundle.personalOverride).toBeNull();

    await switchWorkspace(app, adminCookie, "ws_nova", 200);
    await apiJson(app, "/api/navigation/workspace", {
      method: "DELETE",
      cookie: adminCookie,
      expectStatus: 200,
    });

    await switchWorkspace(app, multiCookie, "ws_nova", 200);

    const { data: novaBundle } = await apiJson<NavigationBundle>(
      app,
      "/api/navigation",
      { cookie: multiCookie },
    );
    expect(novaBundle.workspaceConfig).toEqual({ version: 1, sections: [] });
    expect(novaBundle.personalOverride).toBeNull();
  });

  test("audit log records workspace navigation update and reset", async () => {
    const app = testApp();
    const adminCookie = await signInSeed(app, "platformAdmin");

    await apiJson(app, "/api/navigation/workspace", {
      method: "PUT",
      cookie: adminCookie,
      body: TEST_VALID_WORKSPACE_NAV,
    });
    const { data: resetNav } = await apiJson<{ success: boolean }>(
      app,
      "/api/navigation/workspace",
      { method: "DELETE", cookie: adminCookie, expectStatus: 200 },
    );
    expect(resetNav.success).toBe(true);

    const { data: audit } = await apiJson<{
      items: { action: string; resource: string }[];
      total: number;
    }>(app, "/api/audit?page=1&pageSize=20", {
      cookie: adminCookie,
      expectStatus: 200,
    });
    const actions = audit.items.map((i) => i.action);
    expect(actions).toContain("navigation.workspace.update");
    expect(actions).toContain("navigation.workspace.reset");

    await apiExpectEmptyPageKeepsTotal(
      app,
      adminCookie,
      "/api/audit?page=1&pageSize=20",
      "/api/audit?page=9999&pageSize=5",
    );
    expect(audit.total).toBeGreaterThan(0);
  });
});

describe("@strut/api security & enterprise", () => {
  test("workspace security policy uses seeded TTL and max minPasswordLength", async () => {
    const app = testApp();
    const db = testDb();
    expect(await loadUserMaxMinPasswordLength(db, "usr_nova_admin")).toBe(10);
    expect(await loadUserMaxMinPasswordLength(db, "usr_acme_ops")).toBe(8);

    const started = Date.now();
    const { res } = await signIn(app, "kevin.tan@nova.local", "Admin123!");
    expect(res.status).toBe(200);
    const expiresAt = await readLatestSessionExpiresAt(
      db,
      "kevin.tan@nova.local",
    );
    expect(expiresAt).not.toBeNull();
    if (!expiresAt) return;
    const ttlMs = expiresAt.getTime() - started;
    const novaTtlMs = 72 * 3_600_000;
    expect(ttlMs).toBeGreaterThan(novaTtlMs - 15_000);
    expect(ttlMs).toBeLessThan(novaTtlMs + 15_000);
  });

  test("lowering sessionTtlHours clamps existing member sessions", async () => {
    const app = testApp();
    const db = testDb();
    const adminCookie = await signInAdminWorkspace(app, "ws_nova");
    await signIn(app, "kevin.tan@nova.local", "Admin123!");
    const beforeExpires = await readLatestSessionExpiresAt(
      db,
      "kevin.tan@nova.local",
    );
    expect(beforeExpires).not.toBeNull();
    if (!beforeExpires) return;

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: adminCookie,
      body: { sessionTtlHours: 1 },
      expectStatus: 200,
    });

    const afterExpires = await readLatestSessionExpiresAt(
      db,
      "kevin.tan@nova.local",
    );
    expect(afterExpires).not.toBeNull();
    if (!afterExpires) return;
    const remainingMs = afterExpires.getTime() - Date.now();
    expect(remainingMs).toBeLessThan(1.1 * 3_600_000);
    expect(remainingMs).toBeGreaterThan(0.4 * 3_600_000);
    expect(afterExpires.getTime()).toBeLessThan(beforeExpires.getTime());

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: adminCookie,
      body: { sessionTtlHours: 72 },
    });
  });

  test("workspace minPasswordLength blocks sign-up and credential changes", async () => {
    const app = testApp();
    const adminCookie = await signInAdminWorkspace(app, "ws_acme");
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: adminCookie,
      body: { minPasswordLength: 12 },
      expectStatus: 200,
    });
    try {
      const retryEmail = `short.retry.${crypto.randomUUID().slice(0, 8)}@strut.dev`;
      await apiJson(app, "/api/auth/sign-up/email", {
        method: "POST",
        body: {
          name: "Short Pass",
          email: retryEmail,
          password: "Abcd1234!",
        },
        expectStatus: 400,
      });
      await apiJson(app, "/api/auth/sign-up/email", {
        method: "POST",
        body: {
          name: "Short Pass Retry",
          email: retryEmail,
          password: "Abcd1234!567",
        },
        expectStatusIn: [200, 201],
      });

      await apiJson(app, "/api/auth/sign-up/email", {
        method: "POST",
        body: {
          name: "Short Pass",
          email: `short.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
          password: "Abcd1234!",
        },
        expectStatus: 400,
      });

      const { data: resetBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/users/usr_acme_ops/reset-password",
        {
          method: "POST",
          cookie: adminCookie,
          body: { newPassword: "Abcd1234!" },
          expectStatus: 400,
        },
      );
      expect(resetBody.error.code).toBe("VALIDATION_ERROR");

      const memberCookie = await signInSeed(app, "dimasMember");
      await apiJson(app, "/api/profile/password", {
        method: "POST",
        cookie: memberCookie,
        body: {
          currentPassword: "Member123!",
          newPassword: "Abcd1234!",
        },
        expectStatus: 400,
      });
      await apiJson(app, "/api/auth/change-password", {
        method: "POST",
        cookie: memberCookie,
        body: {
          currentPassword: "Member123!",
          newPassword: "Abcd1234!",
        },
        expectStatus: 400,
      });

      await apiJson(app, "/api/users", {
        method: "POST",
        cookie: adminCookie,
        body: {
          name: "Short Password",
          email: `short.user.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
          password: "Abcd1234!",
          roleIds: ["role_acme_member"],
          groupIds: [],
        },
        expectStatus: 400,
      });
    } finally {
      await apiJson(app, "/api/settings", {
        method: "PATCH",
        cookie: adminCookie,
        body: { minPasswordLength: 8 },
      });
    }
  });

  test("tenant admin cannot reset platform administrator password", async () => {
    const app = testApp();
    const acmeCookie = await signInSeed(app, "acmeAdmin");
    await apiJson(app, "/api/users/usr_platform_admin/reset-password", {
      method: "POST",
      cookie: acmeCookie,
      body: { newPassword: "HackedPassword123!" },
      expectStatus: 403,
    });
  });

  test(
    "delegated RBAC, webhooks, and password reset revoke sessions",
    async () => {
      await withTestApp(async ({ app }) => {
        const adminCookie = await signInAdminWorkspace(app, "ws_acme");

        const { data: role } = await apiJson<{ id: string }>(
          app,
          "/api/rbac/roles",
          {
            method: "POST",
            cookie: adminCookie,
            body: {
              slug: "delegated_mgr",
              name: "Delegated Manager",
              permissions: ["rbac:manage", "users:manage", "settings:manage"],
            },
            expectStatus: 201,
          },
        );

        await apiJson(app, "/api/users/usr_acme_ops/roles", {
          method: "PUT",
          cookie: adminCookie,
          body: { roleIds: [role.id] },
        });

        const { cookie: mgrCookie } = await signInSeedCredentials(
          app,
          "dimasMember",
        );

        await apiExpectCalls(app, mgrCookie, [
          {
            path: "/api/rbac/roles",
            method: "POST",
            body: {
              slug: "evil_super",
              name: "Evil Super",
              permissions: ["*:*"],
            },
            expectStatus: 403,
          },
          {
            path: "/api/users/usr_platform_admin/roles",
            method: "PUT",
            body: { roleIds: ["role_acme_tenant_admin"] },
            expectStatus: 403,
          },
          {
            path: "/api/settings",
            method: "PATCH",
            body: { defaultSignupRoleId: "role_acme_tenant_admin" },
            expectStatus: 403,
          },
        ]);

        await apiJson(
          app,
          "/api/rbac/roles/role_acme_tenant_admin/permissions",
          {
            method: "PUT",
            cookie: adminCookie,
            body: { permissions: ["rbac:manage"] },
            expectStatus: 400,
          },
        );

        const { data: signupHolder } = await apiJson<{ id: string }>(
          app,
          "/api/rbac/roles",
          {
            method: "POST",
            cookie: adminCookie,
            body: {
              slug: `signup_holder_${crypto.randomUUID().slice(0, 6)}`,
              name: "Signup default holder",
              permissions: ["records:read"],
            },
            expectStatus: 201,
          },
        );
        await apiJson(app, "/api/settings", {
          method: "PATCH",
          cookie: adminCookie,
          body: {
            allowPublicSignUp: true,
            defaultSignupRoleId: signupHolder.id,
          },
        });
        const { data: deleteDefaultRole } = await apiJson<{
          error: { code: string };
        }>(app, `/api/rbac/roles/${signupHolder.id}`, {
          method: "DELETE",
          cookie: adminCookie,
          expectStatus: 400,
        });
        expect(deleteDefaultRole.error.code).toBe("VALIDATION_ERROR");
        await apiJson(app, "/api/settings", {
          method: "PATCH",
          cookie: adminCookie,
          body: { defaultSignupRoleId: "role_acme_member" },
        });
        await apiJson(app, `/api/rbac/roles/${signupHolder.id}`, {
          method: "DELETE",
          cookie: adminCookie,
          expectStatus: 200,
        });

        const { data: rolesBody } = await apiJson<{
          roles: Array<{ id: string; permissions: string[] }>;
        }>(app, "/api/rbac", { cookie: adminCookie });
        const superAdminRole = rolesBody.roles.find((r) =>
          r.permissions.includes("*:*"),
        );
        expect(superAdminRole).toBeDefined();

        const { data: groupMgrRole } = await apiJson<{ id: string }>(
          app,
          "/api/rbac/roles",
          {
            method: "POST",
            cookie: adminCookie,
            body: {
              slug: "groups_mgr",
              name: "Delegated Group Manager",
              permissions: ["groups:read", "groups:manage"],
            },
            expectStatus: 201,
          },
        );

        await apiJson(app, "/api/users/usr_acme_ops/roles", {
          method: "PUT",
          cookie: adminCookie,
          body: { roleIds: [groupMgrRole.id] },
        });

        const { cookie: groupDelegateCookie } = await signInSeedCredentials(
          app,
          "dimasMember",
        );

        const { data: privGrp } = await apiJson<{ id: string }>(
          app,
          "/api/groups",
          {
            method: "POST",
            cookie: adminCookie,
            body: { name: "PrivGroup", description: "test" },
            expectStatus: 201,
          },
        );

        if (superAdminRole) {
          await apiJson(app, `/api/groups/${privGrp.id}/roles`, {
            method: "PUT",
            cookie: adminCookie,
            body: { roleIds: [superAdminRole.id] },
          });
        }

        const { data: lowGrp } = await apiJson<{ id: string }>(
          app,
          "/api/groups",
          {
            method: "POST",
            cookie: groupDelegateCookie,
            body: { name: "LowGroup", description: "test" },
            expectStatus: 201,
          },
        );

        await apiExpectCalls(app, groupDelegateCookie, [
          {
            path: `/api/groups/${privGrp.id}/members`,
            method: "PUT",
            body: { userIds: ["usr_acme_ops"] },
            expectStatus: 403,
          },
          {
            path: `/api/groups/${privGrp.id}/roles`,
            method: "PUT",
            body: { roleIds: [] as string[] },
            expectStatus: 403,
          },
          {
            path: `/api/groups/${privGrp.id}`,
            method: "DELETE",
            expectStatus: 403,
          },
          {
            path: `/api/groups/${lowGrp.id}/members`,
            method: "PUT",
            body: { userIds: ["usr_acme_ops"] },
            expectStatus: 200,
          },
          {
            path: `/api/groups/${lowGrp.id}`,
            method: "DELETE",
            expectStatus: 200,
          },
        ]);

        const { data: list } = await apiJson<{ secret: string }[]>(
          app,
          "/api/webhooks",
          { cookie: adminCookie },
        );
        expect(list[0]?.secret).toBe("whsec_••••");
        expect(list[0]?.secret).not.toContain("live_acme");

        const { data: rotated } = await apiJson<{ secret: string }>(
          app,
          "/api/webhooks/wh_acme_01/rotate-secret",
          { method: "POST", cookie: adminCookie },
        );
        expect(rotated.secret).not.toContain("••••");

        const { cookie: memberCookie } = await signInSeedCredentials(
          app,
          "dimasMember",
        );
        await apiJson(app, "/api/users/usr_acme_ops/reset-password", {
          method: "POST",
          cookie: adminCookie,
          body: { newPassword: "NewPassword123!" },
        });
        await apiJson(app, "/api/me", {
          cookie: memberCookie,
          expectStatus: 401,
        });
      });
    },
    HEAVY_PG_HTTP_MS,
  );

  test("lists workspaces with live quota counts and creates a workspace", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_acme");

    const { data: list } = await apiJson<
      {
        id: string;
        usedSeats: number;
        usedRecords: number;
        usedWebhooks: number;
      }[]
    >(app, "/api/workspaces", { cookie, expectStatus: 200 });
    expect(list.length).toBeGreaterThanOrEqual(3);
    const acme = list.find((w) => w.id === "ws_acme");
    expect(acme?.usedSeats).toBeGreaterThanOrEqual(2);
    expect(acme?.usedRecords).toBeGreaterThan(0);
    expect(acme?.usedWebhooks).toBeGreaterThan(0);

    const { data: created } = await apiJson<{ usedSeats: number }>(
      app,
      "/api/workspaces",
      {
        method: "POST",
        cookie,
        expectStatus: 201,
        body: {
          name: "EMEA Hub",
          slug: `emea-${crypto.randomUUID().slice(0, 8)}`,
          domain: "emea.strut.local",
        },
      },
    );
    expect(created.usedSeats).toBe(1);
  });

  test("creates and decides an approval workflow", async () => {
    const app = testApp();
    const { cookie: memberCookie } = await signInSeedCredentials(
      app,
      "dimasMember",
    );
    const adminCookie = await signInSeed(app, "platformAdmin");

    await apiJson(app, "/api/approvals?status=not-a-status", {
      cookie: memberCookie,
      expectStatus: 400,
    });

    const approvalBody = {
      title: "Approve test release",
      targetId: "rec_acm_003",
      assigneeRoleId: "role_acme_tenant_admin",
    };
    const { data: created } = await apiJson<{ id: string; status: string }>(
      app,
      "/api/approvals",
      {
        method: "POST",
        cookie: memberCookie,
        expectStatus: 201,
        body: approvalBody,
      },
    );
    expect(created.status).toBe("pending");

    await apiJson(app, "/api/approvals", {
      method: "POST",
      cookie: memberCookie,
      expectStatus: 404,
      body: { ...approvalBody, assigneeRoleId: "role_nova_tenant_admin" },
    });

    await apiJson(app, `/api/approvals/${created.id}/decide`, {
      method: "POST",
      cookie: memberCookie,
      expectStatus: 403,
      body: { decision: "approved" },
    });

    await switchWorkspace(app, adminCookie, "ws_acme");

    await apiJson(app, `/api/approvals/${created.id}/decide`, {
      method: "POST",
      cookie: adminCookie,
      body: {},
      expectStatus: 400,
    });

    const { data: decided } = await apiJson<{ status: string }>(
      app,
      `/api/approvals/${created.id}/decide`,
      {
        method: "POST",
        cookie: adminCookie,
        expectStatus: 200,
        body: { decision: "approved", decisionNote: "Verified in test" },
      },
    );
    expect(decided.status).toBe("approved");

    await apiJson(app, `/api/approvals/${created.id}/decide`, {
      method: "POST",
      cookie: adminCookie,
      expectStatus: 409,
      body: { decision: "rejected" },
    });
  });

  test("computes overview analytics and simulates RBAC policy", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_acme");

    const { data: analytics } = await apiJson<{
      kpis: { totalRecords: number; pendingApprovals: number };
    }>(app, "/api/analytics/overview?range=30d", {
      cookie,
      expectStatus: 200,
    });
    expect(analytics.kpis.totalRecords).toBeGreaterThan(0);
    expect(analytics.kpis.pendingApprovals).toBeGreaterThan(0);

    for (const [body, allowed] of [
      [{ userId: "usr_platform_admin", permission: "approvals:decide" }, true],
      [{ userId: "usr_acme_ops", permission: "rbac:manage" }, false],
    ] as const) {
      const { data } = await apiJson<{ allowed: boolean }>(
        app,
        "/api/rbac/simulate",
        {
          method: "POST",
          cookie,
          expectStatus: 200,
          body,
        },
      );
      expect(data.allowed).toBe(allowed);
    }

    await apiJson(app, "/api/rbac/simulate", {
      method: "POST",
      cookie,
      expectStatus: 400,
      body: { userId: "", permission: "" },
    });

    await switchWorkspace(app, cookie, "ws_nova", 200);

    const { data: wsBody } = await apiJson<{
      items: { workspaceId: string }[];
    }>(app, "/api/records?pageSize=10", { cookie, expectStatus: 200 });
    expect(wsBody.items.length).toBeGreaterThan(0);
    expect(wsBody.items.every((r) => r.workspaceId === "ws_nova")).toBe(true);

    const { data: novaSettings } = await apiJson<{
      defaultSignupRoleId: string;
    }>(app, "/api/settings", { cookie, expectStatus: 200 });
    expect(novaSettings.defaultSignupRoleId).toBe("role_nova_member");
    expect(novaSettings.defaultSignupRoleId).not.toContain("acme");

    const { res: meRes } = await apiJson(app, "/api/me", { cookie });
    expect(meRes.headers.get("cache-control")).toBe("no-store");
    const { res: pubRes } = await apiJson(app, "/api/settings/public");
    expect(pubRes.headers.get("cache-control")).toBe("public, max-age=30");
  });

  test("Audit filters (action, targetId, dateFrom, dateTo) & IP capture", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_acme");

    const { data: rec } = await apiJson<{ id: string }>(app, "/api/records", {
      method: "POST",
      cookie,
      expectStatus: 201,
      headers: { "x-forwarded-for": "203.0.113.42" },
      body: testAcmeRecordBody("Audit Filter Target"),
    });

    const today = new Date().toISOString().slice(0, 10);
    const { data: auditBody } = await apiJson<{
      items: { action: string; targetId: string; ipAddress: string | null }[];
    }>(
      app,
      `/api/audit?action=records.create&targetId=${rec.id}&dateFrom=${today}&dateTo=${today}`,
      { cookie, expectStatus: 200 },
    );
    expect(auditBody.items.length).toBeGreaterThanOrEqual(1);
    expect(auditBody.items[0]?.targetId).toBe(rec.id);
    expect(auditBody.items[0]?.ipAddress).toBe("203.0.113.42");
  });

  test("Webhooks: test HMAC, emitEvent delivery, full signature verify, delete blocks replay", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_acme");

    const { data: testDelivery } = await apiJson<{
      id: string;
      success: boolean;
      requestHeaders: Record<string, string>;
    }>(app, "/api/webhooks/wh_acme_01/test", {
      method: "POST",
      cookie,
      expectStatus: 201,
    });
    expect(testDelivery.success).toBe(true);
    expect(testDelivery.requestHeaders["x-strut-signature"]).toContain("v1=");
    await apiJson(app, `/api/webhooks/deliveries/${testDelivery.id}/replay`, {
      method: "POST",
      cookie,
      expectStatus: 201,
    });

    const recordBody = testAcmeRecordBody("Webhook Trigger Record", {
      priority: "high",
      amountCents: 2000,
    });
    const { data: wh } = await apiJson<{ id: string; secret: string }>(
      app,
      "/api/webhooks",
      {
        method: "POST",
        cookie,
        expectStatus: 201,
        body: {
          name: "Wave1 Hook",
          url: "https://example.com/hook",
          events: ["records.created"],
        },
      },
    );

    await apiJson(app, "/api/records", {
      method: "POST",
      cookie,
      expectStatus: 201,
      body: recordBody,
    });

    const { data: deliveries } = await apiJson<
      {
        id: string;
        requestHeaders: Record<string, string> | null;
        payload: Record<string, unknown>;
      }[]
    >(app, `/api/webhooks/${wh.id}/deliveries`, {
      cookie,
      expectStatus: 200,
    });
    expect(deliveries.length).toBeGreaterThanOrEqual(1);
    const sigHeader =
      deliveries[0]?.requestHeaders?.["x-strut-signature"] ?? "";
    const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(sigHeader);
    expect(match).not.toBeNull();
    if (match) {
      const body = stableWebhookJsonBody(deliveries[0]?.payload);
      const expected = await signWebhookHmacSha256(
        wh.secret,
        `${match[1]}.${body}`,
      );
      expect(match[2]).toBe(expected);
    }

    const { data: removed } = await apiJson<{ success: boolean }>(
      app,
      `/api/webhooks/${wh.id}`,
      { method: "DELETE", cookie, expectStatus: 200 },
    );
    expect(removed.success).toBe(true);
    const { data: auditRemove } = await apiJson<{ items: unknown[] }>(
      app,
      `/api/audit?action=webhooks.remove&targetId=${wh.id}`,
      { cookie, expectStatus: 200 },
    );
    expect(auditRemove.items.length).toBeGreaterThanOrEqual(1);

    await apiJson(app, `/api/webhooks/deliveries/${deliveries[0]?.id}/replay`, {
      method: "POST",
      cookie,
      expectStatus: 404,
    });
  });

  test("Approvals: notifies approvers with deeplink & applies whitelisted payloadAfter to record", async () => {
    const app = testApp();
    const adminCookie = await signInAdminWorkspace(app, "ws_acme");
    const { cookie: managerCookie } = await signInSeedCredentials(
      app,
      "acmeAdmin",
    );

    const { data: rec } = await apiJson<{ id: string }>(app, "/api/records", {
      method: "POST",
      cookie: managerCookie,
      expectStatus: 201,
      body: testAcmeRecordBody("Before Approval", {
        status: "draft",
        priority: "low",
        ownerName: "Mgr",
        amountCents: 500,
      }),
    });

    const { data: rbac } = await apiJson<{
      roles: { id: string; slug: string }[];
    }>(app, "/api/rbac", { cookie: adminCookie, expectStatus: 200 });
    const adminRoleId =
      rbac.roles.find((r) => r.slug === "tenant_admin")?.id ??
      "role_acme_tenant_admin";

    const { data: apr } = await apiJson<{ id: string }>(app, "/api/approvals", {
      method: "POST",
      cookie: managerCookie,
      expectStatus: 201,
      body: {
        type: "record.release",
        priority: "high",
        title: "Activate record",
        targetResource: "records",
        targetId: rec.id,
        assigneeRoleId: adminRoleId,
        slaHours: 48,
        payloadAfter: { status: "active", title: "After Approval" },
      },
    });

    const { data: notifsBody } = await apiJson<{
      items: {
        entityType: string | null;
        entityId: string | null;
        actionUrl: string | null;
      }[];
    }>(app, "/api/notifications", { cookie: adminCookie, expectStatus: 200 });
    const foundNotif = notifsBody.items.find(
      (n) => n.entityType === "approval" && n.entityId === apr.id,
    );
    expect(foundNotif).toBeDefined();
    expect(foundNotif?.actionUrl).toBe(`/dashboard/approvals?focus=${apr.id}`);

    await apiJson(app, `/api/approvals/${apr.id}/decide`, {
      method: "POST",
      cookie: adminCookie,
      expectStatus: 200,
      body: { decision: "approved" },
    });

    const { data: updatedRec } = await apiJson<{
      status: string;
      title: string;
    }>(app, `/api/records/${rec.id}`, {
      cookie: adminCookie,
      expectStatus: 200,
    });
    expect(updatedRec.status).toBe("active");
    expect(updatedRec.title).toBe("After Approval");
  });

  test("approval approve rejects stale payloadBefore when record changed", async () => {
    const app = testApp();
    const adminCookie = await signInAdminWorkspace(app, "ws_acme");
    const { cookie: managerCookie } = await signInSeedCredentials(
      app,
      "dimasMember",
    );
    await switchWorkspace(app, managerCookie, "ws_acme");
    const { data: rec } = await apiJson<{
      id: string;
      title: string;
      status: string;
    }>(app, "/api/records", {
      method: "POST",
      cookie: managerCookie,
      expectStatus: 201,
      body: testAcmeRecordBody("Before approval", {
        status: "draft",
        priority: "low",
        ownerName: "Mgr",
        amountCents: 500,
      }),
    });
    const { data: apr } = await apiJson<{ id: string }>(app, "/api/approvals", {
      method: "POST",
      cookie: managerCookie,
      expectStatus: 201,
      body: {
        type: "record.release",
        priority: "high",
        title: "Stale guard",
        targetResource: "records",
        targetId: rec.id,
        assigneeRoleId: "role_acme_tenant_admin",
        payloadBefore: { title: rec.title, status: rec.status },
        payloadAfter: { status: "active" },
      },
    });
    await apiJson(app, `/api/records/${rec.id}`, {
      method: "PATCH",
      cookie: managerCookie,
      expectStatus: 200,
      body: { title: "Changed after request" },
    });
    const { data: decideErr } = await apiJson<{ error: { code: string } }>(
      app,
      `/api/approvals/${apr.id}/decide`,
      {
        method: "POST",
        cookie: adminCookie,
        expectStatus: 409,
        body: { decision: "approved" },
      },
    );
    expect(decideErr.error.code).toBe("CONFLICT");
  });
});

describe("@strut/api acme records & group RBAC", () => {
  let acmeCookie: string;

  beforeEach(async () => {
    const app = testApp();
    await resetAcmeOpsGroupRoles(app);
    acmeCookie = await signInAdminWorkspace(app, "ws_acme");
  });

  test("PATCH /api/records/:id updates record and returns 404 on missing id", async () => {
    const app = testApp();
    const { data: updated } = await apiJson<{ title: string; status: string }>(
      app,
      "/api/records/rec_acm_001",
      {
        method: "PATCH",
        cookie: acmeCookie,
        expectStatus: 200,
        body: { title: "Updated Title", status: "active" },
      },
    );
    expect(updated.title).toBe("Updated Title");
    expect(updated.status).toBe("active");

    const { data: comment } = await apiJson<{ id: string; body: string }>(
      app,
      "/api/records/rec_acm_001/comments",
      {
        method: "POST",
        cookie: acmeCookie,
        expectStatus: 201,
        body: { body: "LGTM" },
      },
    );
    expect(comment.body).toBe("LGTM");

    const { data: missingPatch } = await apiJson<{ error: { code: string } }>(
      app,
      "/api/records/rec_missing",
      {
        method: "PATCH",
        cookie: acmeCookie,
        expectStatus: 404,
        body: { title: "Nope" },
      },
    );
    expect(missingPatch.error.code).toBe("NOT_FOUND");

    await apiExpectCalls(app, acmeCookie, [
      {
        path: "/api/records/rec_missing/comments",
        method: "POST",
        body: { body: "Nope" },
        expectStatus: 404,
        expectErrorCode: "NOT_FOUND",
      },
      {
        path: "/api/records/rec_missing/comments",
        method: "GET",
        expectStatus: 404,
        expectErrorCode: "NOT_FOUND",
      },
    ]);
  });

  test("record delete requires records:delete", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "dimasMember");
    await switchWorkspace(app, cookie, "ws_acme");
    const { data: single } = await apiJson<{ error: { code: string } }>(
      app,
      "/api/records/rec_acm_001",
      { method: "DELETE", cookie, expectStatus: 403 },
    );
    expect(single.error.code).toBe("FORBIDDEN");
    const { data: bulk } = await apiJson<{ error: { code: string } }>(
      app,
      "/api/records/bulk",
      {
        method: "POST",
        cookie,
        body: { ids: ["rec_acm_001"], action: "delete" },
        expectStatus: 403,
      },
    );
    expect(bulk.error.code).toBe("FORBIDDEN");
    const { data: probe } = await apiJson<{ id: string }>(app, "/api/records", {
      method: "POST",
      cookie,
      expectStatus: 201,
      body: testAcmeRecordBody("Member bulk archive probe"),
    });
    const { data: archived } = await apiJson<{ affected: number }>(
      app,
      "/api/records/bulk",
      {
        method: "POST",
        cookie,
        body: { ids: [probe.id], action: "archive" },
        expectStatus: 200,
      },
    );
    expect(archived.affected).toBe(1);
  });

  test("inclusive UTC date range and multi-sort allowlist", async () => {
    const app = testApp();
    await seedAcmeRecordDates(testDb());

    const { data: rangeBody } = await apiJson<{ total: number }>(
      app,
      "/api/records?dateFrom=2026-10-01&dateTo=2026-10-03&pageSize=10",
      { cookie: acmeCookie, expectStatus: 200 },
    );
    expect(rangeBody.total).toBe(3);

    const { data: sortedBody } = await apiJson<{
      items: { status: string; amountCents: number }[];
    }>(
      app,
      "/api/records?sort=evil.drop,status.asc,amountCents.desc&pageSize=10",
      { cookie: acmeCookie, expectStatus: 200 },
    );
    expect(sortedBody.items.length).toBe(10);
    expect(sortedBody.items[0]?.status).toBe("active");
  });

  test("list pagination keeps total, summary, and pageCount stable on empty pages", async () => {
    const app = testApp();
    const { data: page1 } = await apiJson<{
      items: unknown[];
      total: number;
      pageCount: number;
      summary: { totalAmountCents: number; activeCount: number };
    }>(app, "/api/records?page=1&pageSize=10", {
      cookie: acmeCookie,
      expectStatus: 200,
    });
    expect(page1.total).toBeGreaterThanOrEqual(page1.items.length);
    expect(page1.pageCount).toBeGreaterThanOrEqual(1);
    expect(Number.isSafeInteger(page1.summary.totalAmountCents)).toBe(true);
    expect(page1.summary.totalAmountCents).toBeGreaterThanOrEqual(0);

    const { data: empty } = await apiJson<{
      items: unknown[];
      total: number;
      summary: { totalAmountCents: number; activeCount: number };
    }>(app, "/api/records?page=9999&pageSize=10", {
      cookie: acmeCookie,
      expectStatus: 200,
    });
    expect(empty.items.length).toBe(0);
    expect(empty.total).toBe(page1.total);
    expect(empty.summary.totalAmountCents).toBe(page1.summary.totalAmountCents);
    expect(empty.summary.activeCount).toBe(page1.summary.activeCount);
  });

  test("record codes advance monotonically across create and import", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_nova");
    const stamp = `seq-${crypto.randomUUID().slice(0, 8)}`;
    const num = (code: string) => Number.parseInt(code.replace(/\D/g, ""), 10);
    const { data: a } = await apiJson<{ code: string }>(app, "/api/records", {
      method: "POST",
      cookie,
      expectStatus: 201,
      body: testAcmeRecordBody(`${stamp}-a`),
    });
    const { data: b } = await apiJson<{ code: string }>(app, "/api/records", {
      method: "POST",
      cookie,
      expectStatus: 201,
      body: testAcmeRecordBody(`${stamp}-b`),
    });
    expect(num(b.code)).toBe(num(a.code) + 1);

    await apiJson<{ imported: number }>(app, "/api/records/import", {
      method: "POST",
      cookie,
      expectStatus: 201,
      body: { items: [testAcmeRecordBody(`${stamp}-c`)] },
    });

    const { data: list } = await apiJson<{ items: { code: string }[] }>(
      app,
      `/api/records?search=${encodeURIComponent(stamp)}&pageSize=10`,
      { cookie, expectStatus: 200 },
    );
    const nums = list.items.map((r) => num(r.code)).sort((x, y) => x - y);
    expect(nums.length).toBe(3);
    const base = nums[0] ?? 0;
    expect(nums).toEqual([base, base + 1, base + 2]);
  });

  test("POST /api/records returns 409 when workspace record limit is reached", async () => {
    await withTestApp(async ({ app }) => {
      const cookie = await signInAdminWorkspace(app, "ws_acme");
      const { data: list } = await apiJson<{ total: number }>(
        app,
        "/api/records?pageSize=10",
        { cookie },
      );
      await apiJson(app, "/api/workspaces/ws_acme", {
        method: "PATCH",
        cookie,
        body: { recordLimit: list.total },
      });
      const { data: overBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/records",
        {
          method: "POST",
          cookie,
          body: testAcmeRecordBody("Over quota", {
            status: "draft",
            amountCents: 0,
            ownerName: "Tester",
          }),
          expectStatus: 409,
        },
      );
      expect(overBody.error.code).toBe("QUOTA_EXCEEDED");
    });
  });

  test("records: disjunctive facets, auto STR-XXXX, CRUD, audit & notifications", async () => {
    const app = testApp();
    const cookie = acmeCookie;

    const { data: list } = await apiJson<{
      items: unknown[];
      facets: { status: Record<string, number> };
    }>(app, "/api/records?status=active&pageSize=10", {
      cookie,
      expectStatus: 200,
    });
    expect(list.items.length).toBe(10);
    expect(list.facets.status.draft).toBeGreaterThan(0);

    const { data: created } = await apiJson<{ code: string }>(
      app,
      "/api/records",
      {
        method: "POST",
        cookie,
        body: {
          title: "New Strut Initiative",
          status: "active",
          priority: "high",
          category: "engineering",
          amountCents: 50000,
          ownerName: "Aria Vance",
        },
        expectStatus: 201,
      },
    );
    expect(created.code).toMatch(/^ACM-\d{4}$/);

    const { data: audit } = await apiJson<{ total: number }>(
      app,
      "/api/audit?resource=records",
      { cookie, expectStatus: 200 },
    );
    expect(audit.total).toBeGreaterThan(0);

    const { data: view } = await apiJson<{ id: string }>(
      app,
      "/api/records/views",
      {
        method: "POST",
        cookie,
        body: { name: "Active only", filters: { status: ["active"] } },
        expectStatus: 201,
      },
    );
    const { data: deleted } = await apiJson<{ deleted: boolean }>(
      app,
      `/api/records/views/${view.id}`,
      { method: "DELETE", cookie, expectStatus: 200 },
    );
    expect(deleted.deleted).toBe(true);
    await apiJson(app, `/api/records/views/${view.id}`, {
      method: "DELETE",
      cookie,
      expectStatus: 404,
    });
    await apiJson(app, "/api/records/views/view_missing_001", {
      method: "DELETE",
      cookie,
      expectStatus: 404,
    });
  });

  test("RBAC: member 403 on delete, group role inheritance grants permission", async () => {
    const app = testApp();
    const { cookie } = await signInSeedCredentials(app, "dimasMember");

    await apiJson(app, "/api/records/bulk", {
      method: "POST",
      cookie,
      body: { ids: ["rec_acm_002"], action: "delete" },
      expectStatus: 403,
    });

    const adminCookie = await signInAdminWorkspace(app, "ws_acme");
    await apiJson(app, "/api/groups/grp_acme_ops/roles", {
      method: "PUT",
      cookie: adminCookie,
      body: { roleIds: ["role_acme_manager"] },
      expectStatus: 200,
    });

    await apiJson(app, "/api/records/bulk", {
      method: "POST",
      cookie,
      body: { ids: ["rec_acm_002"], action: "delete" },
      expectStatus: 200,
    });
  });

  test("bulkSetStatus bumps authz_version once per request", async () => {
    const app = testApp();
    const db = testDb();
    const readVersion = () =>
      withSystemDb(db, async (tx) => {
        const [row] = await tx
          .select({ authzVersion: workspaces.authzVersion })
          .from(workspaces)
          .where(eq(workspaces.id, "ws_acme"));
        return row?.authzVersion ?? 0;
      });
    const before = await readVersion();
    await apiJson(app, "/api/users/bulk-status", {
      method: "POST",
      cookie: acmeCookie,
      workspaceId: "ws_acme",
      body: {
        ids: ["usr_acme_ops", "usr_acme_suspended"],
        status: "active",
      },
      expectStatus: 200,
    });
    const after = await readVersion();
    expect(after).toBe(before + 1);
  });

  test("cached /api/me permissions refresh after assignRoles bumps authz_version", async () => {
    const app = testApp();
    const { cookie: memberCookie } = await signInSeedCredentials(
      app,
      "dimasMember",
    );
    const { data: meBefore } = await apiJson<{ permissions: string[] }>(
      app,
      "/api/me",
      { cookie: memberCookie },
    );
    expect(meBefore.permissions.includes("users:read")).toBe(false);
    await apiJson(app, "/api/me", { cookie: memberCookie });
    await apiJson(app, "/api/users/usr_acme_ops/roles", {
      method: "PUT",
      cookie: acmeCookie,
      body: { roleIds: ["role_acme_manager"] },
      expectStatus: 200,
    });
    const { data: meAfter } = await apiJson<{ permissions: string[] }>(
      app,
      "/api/me",
      { cookie: memberCookie },
    );
    expect(meAfter.permissions.includes("users:read")).toBe(true);
  });
});

describe("@strut/api multi-tenancy & karya guards (shared PGlite)", () => {
  beforeEach(async () => {
    await reactivateSeedWorkspaces(testApp());
  });

  test("multi-tenant user switches role & data across Acme -> Nova, blocked from Karya", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "multiTenant");
    await switchWorkspace(app, cookie, "ws_acme");

    const { data: me1 } = await apiJson<{
      activeWorkspace: { id: string; name: string };
      workspaces: { id: string }[];
      permissions: string[];
    }>(app, "/api/me", { cookie });
    expect(me1.activeWorkspace.id).toBe("ws_acme");
    expect(me1.workspaces.map((w) => w.id)).toEqual(["ws_acme", "ws_nova"]);
    expect(me1.permissions).toContain("*:*");

    const { data: acmeRecs } = await apiJson<{
      items: { code: string; workspaceId: string }[];
    }>(app, "/api/records?page=1&pageSize=50", { cookie });
    expect(acmeRecs.items.length).toBeGreaterThan(0);
    expect(acmeRecs.items.every((r) => r.workspaceId === "ws_acme")).toBe(true);
    expect(acmeRecs.items.every((r) => r.code.startsWith("ACM-"))).toBe(true);

    const { data: spoofed } = await apiJson<{
      items: { workspaceId: string }[];
    }>(app, "/api/records?workspaceId=ws_nova", { cookie });
    expect(spoofed.items.every((r) => r.workspaceId === "ws_acme")).toBe(true);

    const { data: me2 } = await apiJson<{
      activeWorkspace: { id: string };
      permissions: string[];
    }>(app, "/api/workspaces/switch", {
      method: "POST",
      cookie,
      body: { workspaceId: "ws_nova" },
      expectStatus: 200,
    });
    expect(me2.activeWorkspace.id).toBe("ws_nova");
    expect(me2.permissions).not.toContain("*:*");
    expect(me2.permissions).not.toContain("users:manage");

    await apiJson(app, "/api/users", { cookie, expectStatus: 403 });

    const { data: novaRecs } = await apiJson<{
      items: { code: string; workspaceId: string }[];
    }>(app, "/api/records?page=1&pageSize=50", { cookie });
    expect(novaRecs.items.length).toBeGreaterThan(0);
    expect(novaRecs.items.every((r) => r.workspaceId === "ws_nova")).toBe(true);
    expect(novaRecs.items.every((r) => r.code.startsWith("NOV-"))).toBe(true);

    await switchWorkspace(app, cookie, "ws_karya", 403);
  });

  test("POST /api/workspaces/switch rejects whitespace-only workspaceId", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "multiTenant");
    await apiJson(app, "/api/workspaces/switch", {
      method: "POST",
      cookie,
      expectStatus: 400,
      body: { workspaceId: "   " },
    });
  });

  test("X-Workspace-Id header mismatch returns 409 TENANT_MISMATCH and forged returns 403", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "multiTenant");
    await switchWorkspace(app, cookie, "ws_acme");
    await apiExpectWorkspaceHeaderGuards(app, cookie);
  });

  test("platform admin creates workspace with auto-provisioned roles & settings", async () => {
    const app = testApp();
    const platCookie = await signInSeed(app, "platformAdmin");
    const slug = `delta-${crypto.randomUUID().slice(0, 8)}`;

    const { data: ws } = await apiJson<{ id: string }>(app, "/api/workspaces", {
      method: "POST",
      cookie: platCookie,
      body: {
        name: "Delta Energy",
        slug,
        domain: `${slug}.strut.local`,
        plan: "enterprise",
      },
      expectStatus: 201,
    });

    await switchWorkspace(app, platCookie, ws.id, 200);

    const { data: rbac } = await apiJson<{ roles: { slug: string }[] }>(
      app,
      "/api/rbac",
      { cookie: platCookie },
    );
    expect(rbac.roles.map((r) => r.slug)).toEqual([
      "tenant_admin",
      "manager",
      "member",
    ]);
  });

  test("POST /api/webhooks uses session workspace, ignoring body workspaceId", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "acmeAdmin");
    const { data: body } = await apiJson<{ workspaceId: string }>(
      app,
      "/api/webhooks",
      {
        method: "POST",
        cookie,
        body: {
          workspaceId: "ws_nova",
          name: "Forged tenant hook",
          url: "https://example.com/forged",
          events: ["records.created"],
        },
        expectStatus: 201,
      },
    );
    expect(body.workspaceId).toBe("ws_acme");
  });

  test("cross-tenant isolation across approvals, webhooks, users, settings, audit & invite/remove global user", async () => {
    const app = testApp();
    const acmeCookie = await signInSeed(app, "acmeAdmin");

    await apiExpectCalls(app, acmeCookie, [
      {
        path: "/api/approvals/apr_nova_01/decide",
        method: "POST",
        body: { decision: "approved" },
        expectStatus: 404,
      },
      {
        path: "/api/webhooks/wh_nova_01",
        method: "DELETE",
        expectStatus: 404,
      },
      { path: "/api/audit/aud_seed_ws_nova", expectStatus: 404 },
    ]);
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: acmeCookie,
      workspaceId: "ws_nova",
      body: { allowPublicSignUp: true },
      expectStatus: 403,
    });

    const { data: listBefore } = await apiJson<{ items: unknown[] }>(
      app,
      "/api/users",
      { cookie: acmeCookie },
    );
    const usersBefore = listBefore.items.length;

    await apiJson(app, "/api/users", {
      method: "POST",
      cookie: acmeCookie,
      body: {
        name: "Deni Wijaya",
        email: "karya.member@strut.dev",
        password: "Member123!",
        roleIds: ["role_acme_member"],
        groupIds: [],
      },
      expectStatus: 409,
    });

    const { data: listAfter } = await apiJson<{ items: unknown[] }>(
      app,
      "/api/users",
      { cookie: acmeCookie },
    );
    expect(listAfter.items.length).toBe(usersBefore);

    const { data: created } = await apiJson<{ id: string; email: string }>(
      app,
      "/api/users",
      {
        method: "POST",
        cookie: acmeCookie,
        body: {
          name: "New Acme Member",
          email: `member.${crypto.randomUUID().slice(0, 8)}@acme.local`,
          password: "Member123!",
          roleIds: ["role_acme_member"],
          groupIds: [],
        },
        expectStatus: 201,
      },
    );
    const memberCookie = await signInExpect(
      app,
      created.email,
      "Member123!",
      200,
    );
    const { data: memberMe } = await apiJson<{ workspaces: { id: string }[] }>(
      app,
      "/api/me",
      { cookie: memberCookie },
    );
    expect(memberMe.workspaces.map((w) => w.id)).toEqual(["ws_acme"]);

    await apiJson(app, `/api/users/${created.id}`, {
      method: "DELETE",
      cookie: acmeCookie,
      expectStatus: 200,
    });
    const { status: memberMeStatus, data: memberMeAfter } = await apiJson<{
      error?: { code: string };
    }>(app, "/api/me", { cookie: memberCookie });
    expect([401, 403]).toContain(memberMeStatus);
    expect(
      ["UNAUTHORIZED", "NO_WORKSPACE_ACCESS"].includes(
        memberMeAfter.error?.code ?? "",
      ),
    ).toBe(true);
  });

  for (const scenario of KARYA_LAST_ADMIN_GUARD_SCENARIOS) {
    test(scenario.name, async () => {
      const app = testApp();
      const cookie = await signInAdminWorkspace(app, "ws_karya");
      await prepareKaryaGroupOnlyAdmin(app, cookie);
      await apiExpectKaryaLastAdminGuard(app, cookie, scenario);
    });
  }

  test("may strip direct tenant_admin when user still has group-granted admin", async () => {
    const app = testApp();
    const cookie = await signInAdminWorkspace(app, "ws_karya");
    await prepareKaryaGroupOnlyAdmin(app, cookie);
    await apiJson(app, "/api/users/usr_karya_member/roles", {
      method: "PUT",
      cookie,
      body: { roleIds: ["role_karya_tenant_admin", "role_karya_member"] },
      expectStatus: 200,
    });
    await apiJson(app, "/api/users/usr_karya_member/roles", {
      method: "PUT",
      cookie,
      body: { roleIds: ["role_karya_member"] },
      expectStatus: 200,
    });
  });

  test("anti-self-lockout and LAST_SUPER_ADMIN_PROTECTED (isolated)", async () => {
    await withTestApp(async ({ app }) => {
      const cookie = await signInAdminWorkspace(app, "ws_karya");

      const { data: selfBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/users/usr_platform_admin/status",
        {
          method: "PATCH",
          cookie,
          body: { status: "suspended" },
          expectStatus: 400,
        },
      );
      expect(selfBody.error.code).toBe("SELF_ACTION_FORBIDDEN");

      const { data: dropBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/users/usr_karya_admin/roles",
        {
          method: "PUT",
          cookie,
          body: { roleIds: ["role_karya_member"] },
          expectStatus: 400,
        },
      );
      expect(dropBody.error.code).toBe("LAST_SUPER_ADMIN_PROTECTED");
    });
  });
});

describe("@strut/api multi-tenancy (isolated PGlite)", () => {
  test("quota enforcement (recordLimit, webhookLimit) and suspended workspace lock", async () => {
    await withTestApp(async ({ app }) => {
      const platCookie = await signInAdminWorkspace(app, "ws_acme");
      await switchWorkspace(app, platCookie, "ws_karya");

      const { data: importBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/records/import",
        {
          method: "POST",
          cookie: platCookie,
          body: {
            items: Array.from({ length: 9 }, (_, i) =>
              testAcmeRecordBody(`Batch ${i}`, { ownerName: "Tester" }),
            ),
          },
          expectStatus: 409,
        },
      );
      expect(importBody.error.code).toBe("QUOTA_EXCEEDED");

      await apiJson(app, "/api/workspaces/ws_karya", {
        method: "PATCH",
        cookie: platCookie,
        body: { webhookLimit: 1 },
        expectStatus: 200,
      });
      const { data: hookBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/webhooks",
        {
          method: "POST",
          cookie: platCookie,
          body: {
            name: "Over webhook quota",
            url: "https://example.com/quota-hook",
            events: ["records.created"],
          },
          expectStatus: 409,
        },
      );
      expect(hookBody.error.code).toBe("QUOTA_EXCEEDED");

      await apiJson(app, "/api/workspaces/ws_karya", {
        method: "PATCH",
        cookie: platCookie,
        body: { seatLimit: 2 },
        expectStatus: 200,
      });
      const { data: seatBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/users",
        {
          method: "POST",
          cookie: platCookie,
          body: {
            name: "Over seat",
            email: `seat.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
            password: "Member123!",
            roleIds: ["role_karya_member"],
            groupIds: [],
          },
          expectStatus: 409,
        },
      );
      expect(seatBody.error.code).toBe("QUOTA_EXCEEDED");

      await apiJson(app, "/api/workspaces/ws_karya", {
        method: "PATCH",
        cookie: platCookie,
        body: { status: "suspended" },
        expectStatus: 200,
      });

      const karyaCookie = await signInSeed(app, "karyaMember");
      const { data: lockedBody } = await apiJson<{ error: { code: string } }>(
        app,
        "/api/records",
        { cookie: karyaCookie, expectStatus: 403 },
      );
      expect(lockedBody.error.code).toBe("WORKSPACE_SUSPENDED");
    });
  });

  test("removed workspace member does not get stale LRU auth on /api/me", async () => {
    await withTestApp(async ({ app }) => {
      const adminCookie = await signInAdminWorkspace(app, "ws_acme");
      const { cookie: memberCookie } = await signInSeedCredentials(
        app,
        "dimasMember",
      );
      await switchWorkspace(app, memberCookie, "ws_acme", 200);
      await apiJson(app, "/api/me", {
        cookie: memberCookie,
        expectStatus: 200,
      });
      await apiJson(app, "/api/me", {
        cookie: memberCookie,
        expectStatus: 200,
      });

      await apiJson(app, "/api/users/usr_acme_ops", {
        method: "DELETE",
        cookie: adminCookie,
        expectStatus: 200,
      });

      const { status, data } = await apiJson<{
        activeWorkspace?: { id: string };
        error?: { code: string };
      }>(app, "/api/me", { cookie: memberCookie });
      if (status === 200) {
        expect(data.activeWorkspace?.id).not.toBe("ws_acme");
      } else {
        expect([401, 403]).toContain(status);
        if (status === 403) {
          expect(data.error?.code).toBe("NO_WORKSPACE_ACCESS");
        }
      }
    });
  });

  test("notification read does not affect another workspace copy for same user", async () => {
    await withTestApp(async ({ app }) => {
      const cookie = await signInSeed(app, "multiTenant");
      await apiJson(app, "/api/notifications/ntf_seed_nova/read", {
        method: "POST",
        cookie,
        expectStatus: 200,
      });

      await switchWorkspace(app, cookie, "ws_nova");

      const { data: list } = await apiJson<{
        items: Array<{ id: string; readAt: string | null }>;
      }>(app, "/api/notifications", { cookie });
      const nova = list.items.find((n) => n.id === "ntf_seed_nova");
      expect(nova?.readAt).toBeNull();
    });
  });
});

describe("@strut/api smoke & signup policy", () => {
  let platCookie: string;

  beforeEach(async () => {
    const app = testApp();
    await reactivateSeedWorkspaces(app);
    await resetPublicSignupPolicySeed(app);
    platCookie = await signInAdminWorkspace(app, "ws_acme");
  });

  test("notifications scope=all, snooze, and workspace isolation", async () => {
    const app = testApp();
    const multiCookie = await signInSeed(app, "multiTenant");
    const { data: scopedAll } = await apiJson<{
      items: { id: string; workspaceId: string }[];
      total: number;
    }>(app, "/api/notifications?scope=all&pageSize=100", {
      cookie: multiCookie,
      expectStatus: 200,
    });
    const ids = new Set(scopedAll.items.map((n) => n.id));
    expect(ids.has("ntf_seed_acme")).toBe(true);
    expect(ids.has("ntf_seed_nova")).toBe(true);
    expect(scopedAll.total).toBeGreaterThanOrEqual(2);

    const { data: beforeSnooze } = await apiJson<{
      items: { id: string }[];
      total: number;
      unreadCount: number;
    }>(app, "/api/notifications?pageSize=50", {
      cookie: multiCookie,
      expectStatus: 200,
    });
    expect(beforeSnooze.items.some((n) => n.id === "ntf_seed_acme")).toBe(true);
    expect(beforeSnooze.unreadCount).toBeGreaterThan(0);
    const { data: emptyPage } = await apiJson<{
      items: unknown[];
      total: number;
      unreadCount: number;
    }>(app, "/api/notifications?page=999&pageSize=10", {
      cookie: multiCookie,
      expectStatus: 200,
    });
    expect(emptyPage.items).toHaveLength(0);
    expect(emptyPage.total).toBeGreaterThanOrEqual(beforeSnooze.total);
    expect(emptyPage.unreadCount).toBeGreaterThan(0);
    await apiJson(app, "/api/notifications/ntf_seed_acme/snooze", {
      method: "POST",
      cookie: multiCookie,
      body: { preset: "1h" },
      expectStatus: 200,
    });
    try {
      const { data: afterSnooze } = await apiJson<{
        items: { id: string }[];
      }>(app, "/api/notifications?pageSize=50", {
        cookie: multiCookie,
        expectStatus: 200,
      });
      expect(afterSnooze.items.some((n) => n.id === "ntf_seed_acme")).toBe(
        false,
      );
    } finally {
      await withSystemDb(testDb(), async (tx) => {
        await tx
          .update(notifications)
          .set({ snoozedUntil: null })
          .where(eq(notifications.id, "ntf_seed_acme"));
      });
    }

    const memberCookie = await signInSeed(app, "dimasMember");
    const { data: memberScope } = await apiJson<{
      items: { id: string; workspaceId: string }[];
    }>(app, "/api/notifications?scope=all&pageSize=100", {
      cookie: memberCookie,
      expectStatus: 200,
    });
    for (const row of memberScope.items) {
      expect(row.workspaceId).toBe("ws_acme");
    }
    expect(memberScope.items.some((n) => n.id === "ntf_seed_nova")).toBe(false);
  });

  test("health, sign-in, /api/me, and sign-out", async () => {
    const app = testApp();
    await apiJson(app, "/api/health", { expectStatus: 200 });

    const { res, cookie } = await signInSeedCredentials(app, "platformAdmin");
    expect(res.status).toBe(200);
    expect(cookie).toContain("better-auth.session_token=");

    const { data: body } = await apiJson<{
      permissions: string[];
      roles: { slug: string }[];
      groups: { id: string }[];
    }>(app, "/api/me", { cookie, expectStatus: 200 });
    expect(body.permissions).toEqual(["*:*"]);
    expect(body.roles.length).toBeGreaterThan(0);
    expect(body.groups).toEqual([]);

    await apiJson(app, "/api/profile", {
      method: "PATCH",
      cookie,
      body: { jobTitle: "Platform admin" },
      expectStatus: 200,
    });

    await apiJson(app, "/api/auth/sign-out", {
      method: "POST",
      cookie,
      expectStatus: 200,
    });
  });

  test("suspended user gets 403 ACCOUNT_SUSPENDED", async () => {
    const app = testApp();
    const { res } = await signIn(app, "omar.farooq@acme.local", "Member123!");
    expect(res.status).toBe(403);
    const body = (await res.json()) as { message?: string };
    expect(body.message?.toLowerCase()).toContain("suspended");
  });

  test("assigns only an active workspace with allowPublicSignUp", async () => {
    const app = testApp();
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: false },
    });
    await switchWorkspace(app, platCookie, "ws_nova");
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: true },
    });

    const email = `signup.${crypto.randomUUID().slice(0, 8)}@strut.dev`;
    const { res: signUpRes } = await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: { name: "Nova Joiner", email, password: "Password123!" },
      expectStatusIn: [200, 201],
    });
    const userCookie = extractCookie(signUpRes);
    const { data: me } = await apiJson<{
      activeWorkspace: { id: string };
      workspaces: { id: string }[];
    }>(app, "/api/me", { cookie: userCookie });
    expect(me.activeWorkspace.id).toBe("ws_nova");
    expect(me.workspaces.some((w) => w.id === "ws_acme")).toBe(false);
    expect(me.workspaces.some((w) => w.id === "ws_nova")).toBe(true);
  });

  test("signup policy: public settings, PATCH validation, and sign-up gates", async () => {
    const app = testApp();
    const db = testDb();

    const { data: open } = await apiJson<{ allowPublicSignUp: boolean }>(
      app,
      "/api/settings/public",
    );
    expect(open.allowPublicSignUp).toBe(true);

    const acmeAdminCookie = await signInSeed(app, "acmeAdmin");
    await withWorkspaceMaintenanceEnabled(app, acmeAdminCookie, async () => {
      const { data: maintSettings } = await apiJson<{
        allowPublicSignUp: boolean;
        maintenanceMode: boolean;
      }>(app, "/api/settings", { cookie: platCookie });
      expect(maintSettings.maintenanceMode).toBe(true);
      expect(maintSettings.allowPublicSignUp).toBe(false);
      const { data: maintPublic } = await apiJson<{
        allowPublicSignUp: boolean;
      }>(app, "/api/settings/public");
      expect(maintPublic.allowPublicSignUp).toBe(false);
      const { data: maintBlocked } = await apiJson<{ message?: string }>(
        app,
        "/api/auth/sign-up/email",
        {
          method: "POST",
          body: {
            name: "Maint Block",
            email: `maint.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
            password: "Password123!",
          },
          expectStatus: 403,
        },
      );
      expect(maintBlocked.message?.toLowerCase()).toContain("sign-up");
      await apiJson(app, "/api/settings", {
        method: "PATCH",
        cookie: platCookie,
        body: { allowPublicSignUp: true },
        expectStatus: 400,
      });
      await apiJson(app, "/api/settings", {
        method: "PATCH",
        cookie: platCookie,
        body: { allowPublicSignUp: true, maintenanceMode: false },
        expectStatus: 200,
      });
      const { data: reopened } = await apiJson<{ allowPublicSignUp: boolean }>(
        app,
        "/api/settings/public",
      );
      expect(reopened.allowPublicSignUp).toBe(true);
    });

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: false },
    });
    const { data: closed } = await apiJson<{ allowPublicSignUp: boolean }>(
      app,
      "/api/settings/public",
    );
    expect(closed.allowPublicSignUp).toBe(false);

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: true },
    });

    await withSystemDb(db, async (tx) => {
      await tx
        .update(appSettings)
        .set({ allowPublicSignUp: false, defaultSignupRoleId: "" })
        .where(eq(appSettings.id, "ws_acme"));
    });
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: true },
      expectStatus: 400,
    });

    await withSystemDb(db, async (tx) => {
      await tx
        .update(appSettings)
        .set({ allowPublicSignUp: true, defaultSignupRoleId: "   " })
        .where(eq(appSettings.id, "ws_acme"));
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "Whitespace Role",
        email: `wsrole.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
        password: "Password123!",
      },
      expectStatus: 403,
    });
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { defaultSignupRoleId: "role_acme_member" },
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "Fixed Role",
        email: `fixed.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
        password: "Password123!",
      },
      expectStatusIn: [200, 201],
    });

    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: { name: "No Email", password: "Password123!" },
      expectStatus: 400,
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "No Password",
        email: `nopw.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
      },
      expectStatus: 400,
    });

    const dupeEmail = `dupe.${crypto.randomUUID().slice(0, 8)}@strut.dev`;
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "Dupe First",
        email: dupeEmail,
        password: "Password123!",
      },
      expectStatusIn: [200, 201],
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "Dupe Second",
        email: dupeEmail,
        password: "Password123!",
      },
      expectStatusIn: [400, 409, 422],
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "After Dupe",
        email: `afterdupe.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
        password: "Password123!",
      },
      expectStatusIn: [200, 201],
    });

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: true, defaultSignupRoleId: "" },
      expectStatus: 400,
    });

    await withSystemDb(db, async (tx) => {
      await tx
        .update(appSettings)
        .set({ allowPublicSignUp: false })
        .where(eq(appSettings.id, "ws_acme"));
      await tx
        .update(appSettings)
        .set({ allowPublicSignUp: true, defaultSignupRoleId: "" })
        .where(eq(appSettings.id, "ws_nova"));
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "No Role",
        email: `norole.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
        password: "Password123!",
      },
      expectStatus: 403,
    });

    await withSystemDb(db, async (tx) => {
      await tx
        .update(appSettings)
        .set({
          allowPublicSignUp: true,
          defaultSignupRoleId: "role_missing_signup",
        })
        .where(eq(appSettings.id, "ws_acme"));
    });
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "Bad Role",
        email: `badrole.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
        password: "Password123!",
      },
      expectStatus: 403,
    });

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { allowPublicSignUp: false },
    });
    const { data: blocked } = await apiJson<{ message?: string }>(
      app,
      "/api/auth/sign-up/email",
      {
        method: "POST",
        body: {
          name: "New User",
          email: `blocked.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
          password: "Password123!",
        },
        expectStatus: 403,
      },
    );
    expect(blocked.message?.toLowerCase()).toContain("sign-up");

    const { data: blockedShortPwd } = await apiJson<{ message?: string }>(
      app,
      "/api/auth/sign-up/email",
      {
        method: "POST",
        body: {
          name: "New User",
          email: `blocked.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
          password: "short",
        },
        expectStatus: 403,
      },
    );
    expect(blockedShortPwd.message?.toLowerCase()).toContain("sign-up");

    await resetPublicSignupPolicySeed(app);

    await apiJson(app, "/api/workspaces/ws_acme", {
      method: "PATCH",
      cookie: platCookie,
      body: { status: "suspended" },
    });
    const { data: suspendedPublic } = await apiJson<{
      allowPublicSignUp: boolean;
    }>(app, "/api/settings/public");
    expect(suspendedPublic.allowPublicSignUp).toBe(false);
    await apiJson(app, "/api/auth/sign-up/email", {
      method: "POST",
      body: {
        name: "Suspended Ws",
        email: `sus.${crypto.randomUUID().slice(0, 8)}@strut.dev`,
        password: "Password123!",
      },
      expectStatus: 403,
    });
    await apiJson(app, "/api/workspaces/ws_acme", {
      method: "PATCH",
      cookie: platCookie,
      body: { status: "active" },
    });

    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie: platCookie,
      body: { defaultSignupRoleId: "role_nova_member" },
      expectStatus: 400,
    });
  });

  test("cannot switch active session into a suspended workspace", async () => {
    const app = testApp();
    await apiJson(app, "/api/workspaces/ws_nova", {
      method: "PATCH",
      cookie: platCookie,
      body: { status: "suspended" },
      expectStatus: 200,
    });
    const { cookie } = await signInSeedCredentials(app, "multiTenant");
    const { data: swErr } = await apiJson<{ error: { code: string } }>(
      app,
      "/api/workspaces/switch",
      {
        method: "POST",
        cookie,
        body: { workspaceId: "ws_nova" },
        expectStatus: 403,
      },
    );
    expect(swErr.error.code).toBe("WORKSPACE_SUSPENDED");
  });

  test("auth falls back from suspended session workspace to another active membership", async () => {
    const app = testApp();
    const { cookie } = await signInSeedCredentials(app, "multiTenant");
    await switchWorkspace(app, cookie, "ws_nova", 200);
    await apiJson(app, "/api/workspaces/ws_nova", {
      method: "PATCH",
      cookie: platCookie,
      body: { status: "suspended" },
      expectStatus: 200,
    });
    const { data: meBody } = await apiJson<{
      activeWorkspace: { id: string };
    }>(app, "/api/me", { cookie, expectStatus: 200 });
    expect(meBody.activeWorkspace.id).toBe("ws_acme");
    await apiJson(app, "/api/records", { cookie, expectStatus: 200 });
  });

  test("cached auth invalidates after workspace suspend bumps authz_version", async () => {
    const app = testApp();
    const { cookie: memberCookie } = await signInSeedCredentials(
      app,
      "karyaMember",
    );
    await apiJson(app, "/api/me", { cookie: memberCookie });
    await apiJson(app, "/api/me", { cookie: memberCookie });
    await apiJson(app, "/api/workspaces/ws_karya", {
      method: "PATCH",
      cookie: platCookie,
      body: { status: "suspended" },
      expectStatus: 200,
    });
    const { data: lockedBody } = await apiJson<{ error: { code: string } }>(
      app,
      "/api/records",
      { cookie: memberCookie, expectStatus: 403 },
    );
    expect(lockedBody.error.code).toBe("WORKSPACE_SUSPENDED");
  });
});

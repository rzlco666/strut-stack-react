import { describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import {
  CreateWebhookSchema,
  err,
  isPublicIp,
  isSafeWebhookUrl,
  ok,
  UpdateWebhookSchema,
} from "@strut/core";
import { auditLogs, workspaceMembers } from "@strut/db/schema";
import { Hono } from "hono";
import { MemoryQueue } from "../batteries-entry";
import { createStrutApp } from "../kernel/create-strut-app";
import {
  clearSignupPendingOnAuthFailure,
  isAuthEmailSignUpPost,
} from "../lib/auth-password-gate";
import {
  clearAuthUserCacheForTests,
  invalidateAuthUserCacheForSession,
  peekCachedAuthUser,
  rememberAuthUser,
} from "../lib/auth-user-cache";
import {
  pickActiveWorkspace,
  pickMembershipSummary,
} from "../lib/auth-workspace-access";
import {
  EMBEDDED_PGLITE_DATABASE_URL,
  parseEnv,
  prepareApiProcessEnv,
} from "../lib/env";
import { createCsrfOriginGuard } from "../lib/middleware";
import {
  isEffectiveTenantAdmin,
  tenantAdminRoleIds,
} from "../lib/privilege-guard";
import {
  postSafeWebhook,
  signWebhookHmacSha256,
  stableWebhookJsonBody,
} from "../lib/safe-https";
import {
  composeWhere,
  createdAtRangeConditions,
  escapeLike,
  ilikeContains,
  likeContainsPattern,
  mapPaginatedWindowRows,
  optionalInArray,
  resolveListWindowAgg,
  uniqueStrings,
  workspaceRecordPrefix,
} from "../lib/sql-helpers";
import {
  resolveScopedWorkspaceId,
  runWithTenantContext,
} from "../lib/tenant-context";
import {
  checkPasswordMinLength,
  clearPendingSignupWorkspacesForTests,
  peekPendingSignupWorkspace,
  rememberPendingSignupWorkspace,
  sessionExpiresAtFromTtlHours,
  takePendingSignupWorkspace,
} from "../lib/workspace-security-policy";
import { AuditService } from "../modules/audit/application/audit.service";
import { DrizzleAuditRepository } from "../modules/audit/infrastructure/audit.drizzle";
import {
  type NotificationPrefsReader,
  NotificationsService,
} from "../modules/notifications/application/notifications.service";
import type { NotificationsRepository } from "../modules/notifications/domain/notifications.port";
import { createStandardModuleRegistry } from "../modules/registry";
import { WebhooksService } from "../modules/webhooks/application/webhooks.service";
import { DrizzleWebhooksRepository } from "../modules/webhooks/infrastructure/webhooks.drizzle";
import type { AuthContextUser } from "../shared/ports";
import {
  apiJson,
  signInSeed,
  TEST_API_ENV,
  withTestApp,
} from "../testing/test-kit";

describe("security static checks", () => {
  test("parseEnv rejects wildcard WEB_ORIGIN and short BETTER_AUTH_SECRET", () => {
    const r1 = parseEnv({
      WEB_ORIGIN: "https://*.example.com",
      DATABASE_URL: "postgres://localhost/db",
      BETTER_AUTH_SECRET: "x".repeat(32),
      BETTER_AUTH_URL: "http://localhost:3001",
    });
    expect(r1.ok).toBe(false);
    const r2 = parseEnv({
      DATABASE_URL: "postgres://localhost/db",
      BETTER_AUTH_SECRET: "short",
      BETTER_AUTH_URL: "http://localhost:3001",
    });
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.error.message).toContain("at least 32 characters");
    }
  });

  test("isSafeWebhookUrl and isPublicIp block SSRF targets", () => {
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
    expect(isPublicIp("2002:abcd::1")).toBe(false);
  });

  test("postSafeWebhook blocks DNS rebinding to private IPs", async () => {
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

  test("webhook schemas strip client workspaceId", () => {
    const created = CreateWebhookSchema.parse({
      name: "Hook",
      url: "https://example.com/hook",
      events: ["records.created"],
      workspaceId: "ws_other",
    });
    expect("workspaceId" in created).toBe(false);

    const updated = UpdateWebhookSchema.parse({
      name: "Updated",
      workspaceId: "ws_other",
    });
    expect("workspaceId" in updated).toBe(false);
  });

  test("createStrutApp throws in production without DATABASE_URL", () => {
    const prior = { ...process.env };
    try {
      process.env.NODE_ENV = "production";
      delete process.env.DATABASE_URL;
      delete process.env.USE_MEMORY_REPO;
      expect(() =>
        createStrutApp({ modules: createStandardModuleRegistry() }),
      ).toThrow();
    } finally {
      if (prior.NODE_ENV !== undefined) {
        process.env.NODE_ENV = prior.NODE_ENV;
      } else {
        delete process.env.NODE_ENV;
      }
      if (prior.DATABASE_URL) process.env.DATABASE_URL = prior.DATABASE_URL;
      else delete process.env.DATABASE_URL;
      if (prior.USE_MEMORY_REPO) {
        process.env.USE_MEMORY_REPO = prior.USE_MEMORY_REPO;
      } else {
        delete process.env.USE_MEMORY_REPO;
      }
    }
  });
});

describe("webhook HMAC parity", () => {
  test("stable body is unchanged after JSON round-trip", () => {
    const payload = {
      workspaceId: "ws_acme",
      type: "records.created",
      data: { title: "x", recordId: "rec_1" },
      id: "evt_1",
    };
    const before = stableWebhookJsonBody(payload);
    const after = stableWebhookJsonBody(JSON.parse(before) as typeof payload);
    expect(after).toBe(before);
  });

  test("subtle HMAC matches Node createHmac", async () => {
    const secret = "whsec_live_abc123";
    const body = `1700000000.${stableWebhookJsonBody({
      id: "evt_x",
      type: "records.created",
      workspaceId: "ws_acme",
      data: { recordId: "rec_1", code: "ACME-001", title: "T" },
    })}`;
    const node = createHmac("sha256", secret).update(body).digest("hex");
    const subtle = await signWebhookHmacSha256(secret, body);
    expect(subtle).toBe(node);
  });
});

describe("@strut/db tenant scope", () => {
  test("withTenantScope is exported from the db package", async () => {
    const { withTenantScope } = await import("@strut/db");
    expect(typeof withTenantScope).toBe("function");
  });
});

describe("request tenant transaction", () => {
  test("profile PATCH stays inside active request tx (PGlite)", async () => {
    await withTestApp(async ({ app }) => {
      const cookie = await signInSeed(app, "platformAdmin");
      await apiJson(app, "/api/profile", {
        method: "PATCH",
        cookie,
        body: { jobTitle: "Regression" },
        expectStatus: 200,
      });
    });
  }, 20_000);
});

describe("sql window helpers", () => {
  test("createdAtRangeConditions uses UTC day bounds", () => {
    expect(createdAtRangeConditions(auditLogs.createdAt)).toEqual([]);
    const conds = createdAtRangeConditions(
      auditLogs.createdAt,
      "2026-03-01",
      "2026-03-31",
    );
    expect(conds).toHaveLength(2);
  });

  test("createCsrfOriginGuard blocks cross-site and mismatched origin on cookie mutations", async () => {
    const webOrigin = "http://localhost:5173";
    const app = new Hono();
    app.use("*", createCsrfOriginGuard(webOrigin, false));
    app.post("/probe", (c) => c.json({ ok: true }));
    const cookie = { cookie: "better-auth.session_token=x" };
    const cross = await app.request("/probe", {
      method: "POST",
      headers: { ...cookie, "sec-fetch-site": "cross-site" },
    });
    expect(cross.status).toBe(403);
    const evil = await app.request("/probe", {
      method: "POST",
      headers: { ...cookie, origin: "https://evil.example" },
    });
    expect(evil.status).toBe(403);
    const ok = await app.request("/probe", {
      method: "POST",
      headers: { ...cookie, origin: webOrigin },
    });
    expect(ok.status).toBe(200);
    const noCookie = await app.request("/probe", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(noCookie.status).toBe(200);
  });

  test("composeWhere and optionalInArray omit undefined filters", () => {
    expect(escapeLike("50%_\\x")).toBe("50\\%\\_\\\\x");
    expect(likeContainsPattern("ab")).toBe("%ab%");
    expect(ilikeContains([], "x")).toBeUndefined();
    expect(uniqueStrings(["a", "a", "b"])).toEqual(["a", "b"]);
    expect(composeWhere()).toBeUndefined();
    expect(
      optionalInArray(workspaceMembers.workspaceId, undefined),
    ).toBeUndefined();
    expect(optionalInArray(workspaceMembers.workspaceId, [])).toBeUndefined();
  });

  test("mapPaginatedWindowRows maps rows and resolves total", async () => {
    const empty = await mapPaginatedWindowRows(
      [] as { total: number; id: string }[],
      async () => 3,
      (r) => r.id,
    );
    expect(empty).toEqual({ items: [], total: 3 });
    const page = await mapPaginatedWindowRows(
      [{ total: 9, id: "a" }],
      async () => 99,
      (r) => r.id,
    );
    expect(page).toEqual({ items: ["a"], total: 9 });
  });

  test("resolveListWindowAgg uses one fallback for multi-metric windows", async () => {
    const zero = { total: 0, amount: 0 };
    const empty = await resolveListWindowAgg(
      [] as { total: number; amount: number }[],
      (r) => ({ total: r.total, amount: r.amount }),
      async () => ({ total: 4, amount: 40 }),
      zero,
    );
    expect(empty).toEqual({ total: 4, amount: 40 });
    const page = await resolveListWindowAgg(
      [{ total: 2, amount: 20 }],
      (r) => ({ total: r.total, amount: r.amount }),
      async () => ({ total: 9, amount: 90 }),
      zero,
    );
    expect(page).toEqual({ total: 2, amount: 20 });
  });

  test("isAuthEmailSignUpPost matches POST /api/auth/sign-up/email only", () => {
    expect(
      isAuthEmailSignUpPost(
        new Request("http://localhost/api/auth/sign-up/email", {
          method: "POST",
        }),
      ),
    ).toBe(true);
    expect(
      isAuthEmailSignUpPost(
        new Request("http://localhost/api/auth/sign-in/email", {
          method: "POST",
        }),
      ),
    ).toBe(false);
  });

  test("pending signup workspace bridges BA hooks by email", () => {
    const target = {
      workspaceId: "ws_acme",
      defaultSignupRoleId: "role_acme_member",
      minPasswordLength: 8,
    };
    rememberPendingSignupWorkspace("  Signup@Strut.dev ", target);
    expect(peekPendingSignupWorkspace("signup@strut.dev")).toEqual(target);
    expect(takePendingSignupWorkspace("signup@strut.dev")).toEqual(target);
    expect(peekPendingSignupWorkspace("signup@strut.dev")).toBeUndefined();
  });

  test("clearSignupPendingOnAuthFailure drops pending on 4xx only", async () => {
    rememberPendingSignupWorkspace("fail4xx@strut.dev", {
      workspaceId: "ws_acme",
      defaultSignupRoleId: "role_acme_member",
      minPasswordLength: 8,
    });
    const req = new Request("http://localhost/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "fail4xx@strut.dev",
        password: "Password123!",
      }),
    });
    await clearSignupPendingOnAuthFailure(
      req,
      new Response(null, { status: 409 }),
    );
    expect(peekPendingSignupWorkspace("fail4xx@strut.dev")).toBeUndefined();

    rememberPendingSignupWorkspace("fail5xx@strut.dev", {
      workspaceId: "ws_acme",
      defaultSignupRoleId: "role_acme_member",
      minPasswordLength: 8,
    });
    const req5 = new Request("http://localhost/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "fail5xx@strut.dev",
        password: "Password123!",
      }),
    });
    await clearSignupPendingOnAuthFailure(
      req5,
      new Response(null, { status: 500 }),
    );
    expect(peekPendingSignupWorkspace("fail5xx@strut.dev")).toBeDefined();
    clearPendingSignupWorkspacesForTests();
  });

  test("clearPendingSignupWorkspacesForTests drops module-scope pending entries", () => {
    rememberPendingSignupWorkspace("flush@strut.dev", {
      workspaceId: "ws_acme",
      defaultSignupRoleId: "role_acme_member",
      minPasswordLength: 8,
    });
    clearPendingSignupWorkspacesForTests();
    expect(peekPendingSignupWorkspace("flush@strut.dev")).toBeUndefined();
  });

  test("DEFAULT_APP_SETTINGS has no tenant-specific signup role fallback", async () => {
    const { DEFAULT_APP_SETTINGS } = await import(
      "@strut/db/workspace-bootstrap"
    );
    expect(DEFAULT_APP_SETTINGS.defaultSignupRoleId).toBe("");
  });

  test("workspaceRecordPrefix derives three-letter codes from workspace ids", () => {
    expect(workspaceRecordPrefix("ws_acme")).toBe("ACM");
    expect(workspaceRecordPrefix("ws_nova")).toBe("NOV");
    expect(workspaceRecordPrefix("ws_karya")).toBe("KRY");
    expect(workspaceRecordPrefix("ws_")).toBe("STR");
  });

  test("isEffectiveTenantAdmin reuses precomputed admin role ids", () => {
    const allRoles = [
      { id: "r_admin", slug: "tenant_admin" },
      { id: "r_mem", slug: "member" },
    ];
    const adminIds = tenantAdminRoleIds(allRoles);
    expect(
      isEffectiveTenantAdmin(
        { roles: [{ slug: "member" }], groups: [{ id: "g1" }] },
        allRoles,
        [{ id: "g1", roleIds: ["r_admin"] }],
        adminIds,
      ),
    ).toBe(true);
    expect(
      isEffectiveTenantAdmin(
        { roles: [{ slug: "member" }], groups: [{ id: "g1" }] },
        allRoles,
        [{ id: "g1", roleIds: ["r_mem"] }],
        adminIds,
      ),
    ).toBe(false);
  });
});

const cacheSampleUser = {
  id: "usr_test",
  name: "Test",
  email: "test@strut.dev",
  status: "active",
  isPlatformAdmin: false,
  activeWorkspaceId: "ws_acme",
  activeWorkspace: {
    id: "ws_acme",
    slug: "acme",
    name: "Acme",
    plan: "starter",
    status: "active",
    region: "ap-southeast-1",
    roleNames: ["Member"],
  },
  workspaces: [],
  roles: [],
  groups: [],
  effectiveRoleIds: [],
  permissions: ["records:read"],
  maintenanceMode: false,
  sessionId: "sess_test",
} satisfies AuthContextUser;

describe("workspace security policy", () => {
  test("checkPasswordMinLength respects workspace minimum", () => {
    const okRes = checkPasswordMinLength("long-enough-secret", 12);
    expect(okRes.ok).toBe(true);
    const bad = checkPasswordMinLength("short", 12);
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.type).toBe("VALIDATION_ERROR");
      expect(bad.error.message).toContain("12");
    }
  });

  test("sessionExpiresAtFromTtlHours uses hour window", () => {
    const now = 1_700_000_000_000;
    const at = sessionExpiresAtFromTtlHours(48, now);
    expect(at.getTime() - now).toBe(48 * 3_600_000);
  });
});

describe("auth user LRU cache", () => {
  test("invalidateAuthUserCacheForSession drops all keys for session", () => {
    clearAuthUserCacheForTests();
    rememberAuthUser("sess_a", "ws_acme", 1, {
      ...cacheSampleUser,
      sessionId: "sess_a",
    });
    rememberAuthUser("sess_a", "ws_nova", 0, {
      ...cacheSampleUser,
      sessionId: "sess_a",
      activeWorkspaceId: "ws_nova",
    });
    rememberAuthUser("sess_b", "ws_acme", 1, {
      ...cacheSampleUser,
      sessionId: "sess_b",
    });
    invalidateAuthUserCacheForSession("sess_a");
    expect(peekCachedAuthUser("sess_a", "ws_acme", 1)).toBeUndefined();
    expect(peekCachedAuthUser("sess_a", "ws_nova", 0)).toBeUndefined();
    expect(peekCachedAuthUser("sess_b", "ws_acme", 1)).toBeDefined();
  });
});

describe("@strut/api kernel & env", () => {
  test("USE_MEMORY_REPO is rejected and prepareApiProcessEnv picks PGlite or Postgres", () => {
    const parsed = parseEnv({
      NODE_ENV: "production",
      USE_MEMORY_REPO: "true",
      DATABASE_URL: "postgresql://localhost/strut",
      BETTER_AUTH_SECRET: "test-secret-key-at-least-32-chars!!",
      BETTER_AUTH_URL: "http://localhost:3001",
      WEB_ORIGIN: "http://localhost:5173",
    });
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error.message).toContain("USE_MEMORY_REPO is removed");
    }

    const legacyEnv = {
      ...TEST_API_ENV,
      USE_MEMORY_REPO: true,
    } as typeof TEST_API_ENV & { USE_MEMORY_REPO: boolean };
    expect(() => createStrutApp({ env: legacyEnv })).toThrow(
      /USE_MEMORY_REPO is removed/,
    );

    const embedded = prepareApiProcessEnv({ NODE_ENV: "development" });
    expect(embedded.useEmbeddedPglite).toBe(true);
    expect(embedded.raw.DATABASE_URL).toBe(EMBEDDED_PGLITE_DATABASE_URL);
    expect(embedded.raw.BETTER_AUTH_SECRET?.length).toBeGreaterThanOrEqual(32);

    const postgres = prepareApiProcessEnv({
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://localhost/strut",
      BETTER_AUTH_SECRET: "test-secret-key-at-least-32-chars!!",
      BETTER_AUTH_URL: "http://localhost:3001",
    });
    expect(postgres.useEmbeddedPglite).toBe(false);
    expect(postgres.raw.DATABASE_URL).toBe("postgresql://localhost/strut");

    const legacyBootstrap = prepareApiProcessEnv({
      NODE_ENV: "development",
      USE_MEMORY_REPO: "true",
    });
    expect(legacyBootstrap.useEmbeddedPglite).toBe(true);
    expect(legacyBootstrap.raw.DATABASE_URL).toBe(EMBEDDED_PGLITE_DATABASE_URL);
  });

  test("createStrutApp rejects embedded PGlite URL without db handle", () => {
    const prior = { ...process.env };
    try {
      process.env.NODE_ENV = "development";
      delete process.env.DATABASE_URL;
      delete process.env.USE_MEMORY_REPO;
      expect(() => createStrutApp()).toThrow(/createPgliteDb/);
    } finally {
      Object.assign(process.env, prior);
    }
  });
});

describe("pickMembershipSummary", () => {
  test("prefers matching workspace id then falls back to first", () => {
    const rows = [{ id: "ws_a" }, { id: "ws_b" }];
    expect(pickMembershipSummary(rows, "ws_b")?.id).toBe("ws_b");
    expect(pickMembershipSummary(rows, "ws_missing")?.id).toBe("ws_a");
  });
});

describe("pickActiveWorkspace", () => {
  const workspaces = [
    { id: "ws_a", status: "active" },
    { id: "ws_b", status: "suspended" },
  ] as const;

  test("members skip suspended session workspace; platform admins keep it", () => {
    expect(pickActiveWorkspace(workspaces, "ws_b", false)?.id).toBe("ws_a");
    expect(pickActiveWorkspace(workspaces, "ws_b", true)?.id).toBe("ws_b");
  });
});

describe("resolveScopedWorkspaceId", () => {
  test("trims explicit id and treats blank as missing", () => {
    runWithTenantContext(
      {
        workspaceId: "ws_acme",
        userId: "usr_x",
        isPlatformAdmin: false,
        ipAddress: null,
        userAgent: null,
        requestId: "req_test",
      },
      () => {
        expect(resolveScopedWorkspaceId(" ws_nova ")).toBe("ws_nova");
        expect(resolveScopedWorkspaceId("")).toBe("ws_acme");
        expect(resolveScopedWorkspaceId("   ")).toBe("ws_acme");
      },
    );
    expect(resolveScopedWorkspaceId(undefined)).toBeUndefined();
  });
});

function stubAuditService() {
  return new AuditService({
    list: async () => ok({ items: [], total: 0 }),
    findById: async () => ok(null),
    append: async () => ok(undefined),
  });
}

function stubNotificationsRepo(
  create: NotificationsRepository["create"] = async () => ok(undefined),
): NotificationsRepository {
  const noop = async () => ok(undefined);
  return {
    listByUser: async () => ok({ items: [], total: 0, unreadCount: 0 }),
    create,
    markRead: noop,
    markUnread: noop,
    archive: noop,
    snooze: noop,
    markAllRead: noop,
    clearRead: noop,
    remove: noop,
  };
}

function dispatchHarness(prefsReader?: NotificationPrefsReader) {
  let createCalls = 0;
  const repo = stubNotificationsRepo(async () => {
    createCalls += 1;
    return ok(undefined);
  });
  const svc = new NotificationsService(repo, prefsReader);
  const base = {
    workspaceId: "ws_acme",
    userId: "usr_x",
    titleKey: "notifications.test" as const,
    bodyParams: null,
  };
  return { svc, base, calls: () => createCalls };
}

describe("scoped workspace resolution", () => {
  test.each([
    ["missing", undefined],
    ["whitespace", "  "],
  ] as const)(
    "audit.log rejects %s workspaceId without tenant context",
    async (_label, workspaceId) => {
      const res = await stubAuditService().log({
        ...(workspaceId === undefined ? {} : { workspaceId }),
        actorId: "usr_x",
        actorEmail: "x@test.dev",
        action: "test.action",
        resource: "test",
        targetId: null,
        metadata: null,
        ipAddress: null,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.type).toBe("VALIDATION_ERROR");
    },
  );

  test("notifications.dispatch respects prefs, prefKey, and fail-open", async () => {
    const prefsOff = dispatchHarness({
      getNotificationPrefs: async () =>
        ok({
          securityAlerts: false,
          recordUpdates: true,
          roleChanges: false,
          systemDigest: true,
        }),
    });
    expect(
      (
        await prefsOff.svc.dispatch({
          ...prefsOff.base,
          type: "security",
          category: "security",
        })
      ).ok,
    ).toBe(true);
    expect(prefsOff.calls()).toBe(0);
    expect(
      (
        await prefsOff.svc.dispatch({
          ...prefsOff.base,
          type: "info",
          category: "records",
        })
      ).ok,
    ).toBe(true);
    expect(prefsOff.calls()).toBe(1);
    await prefsOff.svc.dispatch({
      ...prefsOff.base,
      type: "info",
      category: "approvals",
    });
    expect(prefsOff.calls()).toBe(1);

    const prefKey = dispatchHarness({
      getNotificationPrefs: async () =>
        ok({
          securityAlerts: true,
          recordUpdates: true,
          roleChanges: true,
          systemDigest: false,
        }),
    });
    expect(
      (
        await prefKey.svc.dispatch({
          ...prefKey.base,
          type: "info",
          prefKey: "systemDigest",
        })
      ).ok,
    ).toBe(true);
    expect(prefKey.calls()).toBe(0);

    const failOpen = dispatchHarness({
      getNotificationPrefs: async () =>
        err({ type: "NOT_FOUND", message: "prefs missing" }),
    });
    expect(
      (
        await failOpen.svc.dispatch({
          ...failOpen.base,
          type: "security",
          category: "security",
        })
      ).ok,
    ).toBe(true);
    expect(failOpen.calls()).toBe(1);
  });

  test.each([
    ["missing", undefined],
    ["whitespace", "   "],
  ] as const)(
    "notifications.dispatch rejects %s workspaceId without tenant context",
    async (_label, workspaceId) => {
      const res = await new NotificationsService(
        stubNotificationsRepo(),
      ).dispatch({
        ...(workspaceId === undefined ? {} : { workspaceId }),
        userId: "usr_x",
        titleKey: "notifications.test",
        bodyParams: null,
        type: "info",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.type).toBe("VALIDATION_ERROR");
    },
  );
});

describe("WebhooksService queue dispatch", () => {
  test("emitEvent enqueues work and completes via QueuePort", async () => {
    await withTestApp(async ({ db }) => {
      const audit = new AuditService(new DrizzleAuditRepository(db));
      const repo = new DrizzleWebhooksRepository(db);
      const queue = new MemoryQueue();
      const svc = new WebhooksService(repo, audit, true, queue);
      const wsId = "ws_acme";
      const createdEp = await repo.create(
        wsId,
        {
          name: "Queue Dispatch Hook",
          url: "https://hooks.acme.test/events",
          events: ["records.created"],
        },
        "whsec_live_testsecret1234567890",
      );
      expect(createdEp.ok).toBe(true);
      if (!createdEp.ok) return;

      await svc.emitEvent(wsId, "records.created", { recordId: "rec_test_1" });
      expect(queue.allJobs.length).toBeGreaterThan(0);

      const processed = await queue.processPending({ queue: "webhooks" });
      expect(processed.ok).toBe(true);
      if (processed.ok) {
        expect(processed.data.completed).toBeGreaterThan(0);
      }

      const afterDeliveries = await repo.listDeliveries(
        wsId,
        createdEp.data.id,
      );
      expect(afterDeliveries.ok).toBe(true);
      if (afterDeliveries.ok) {
        expect(afterDeliveries.data.length).toBe(1);
        expect(afterDeliveries.data[0]?.eventType).toBe("records.created");
        expect(afterDeliveries.data[0]?.success).toBe(true);
      }
    });
  });
});

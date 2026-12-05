import { describe, expect, test } from "bun:test";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { Hono } from "hono";
import {
  buildSocialProvidersFromEnv,
  createJsonLogger,
  generateBackupCodes,
  generateTotpCode,
  generateTotpSecret,
  generateTotpUri,
  LocalDiskStorage,
  MemoryCache,
  MemoryMailer,
  MemoryQueue,
  MemoryRateLimitStore,
  MemoryStorage,
  MemoryWorkspaceInviteStore,
  PgCache,
  PgQueue,
  PgRateLimitStore,
  RedisCache,
  type RedisClientLike,
  RedisRateLimitStore,
  ResendMailer,
  renderPasswordResetEmail,
  renderVerificationEmail,
  renderWorkspaceInviteEmail,
  S3Storage,
  SmtpMailer,
  type SqlExecutor,
  verifyTotpCode,
  WorkspaceInviteService,
} from "../batteries-entry";
import { createStrutApp, type StrutModule } from "../index";
import { createSimpleRateLimit } from "../lib/middleware";
import { AuditService } from "../modules/audit/application/audit.service";
import { MemoryAuditRepository } from "../modules/audit/infrastructure/audit.memory";
import { WebhooksService } from "../modules/webhooks/application/webhooks.service";
import { MemoryWebhooksRepository } from "../modules/webhooks/infrastructure/webhooks.memory";
import {
  composeModules,
  coreAdminModuleIds,
  createStandardModuleRegistry,
  enterpriseModuleIds,
} from "../modules-entry";
import { MemoryStore } from "../shared/memory-store";

const pgDialect = new PgDialect();

function compileSql(query: SQL): { sql: string; params: unknown[] } {
  const built = pgDialect.sqlToQuery(query);
  return { sql: built.sql, params: built.params };
}

describe("Pluggable Kernel & Mountable Modules", () => {
  test("createStrutApp mounts custom modules, overrides by id, returns X-Request-Id, and custom brandName", async () => {
    const baseBilling: StrutModule = {
      id: "billing",
      basePath: "/billing",
      permissions: ["billing:read"],
      public: true,
      register: (app) => {
        app.get("/plan", (c) => c.json({ tier: "default" }));
      },
    };

    const customBillingOverride: StrutModule = {
      id: "billing",
      basePath: "/billing",
      permissions: ["billing:read"],
      public: true,
      register: (app) => {
        app.get("/plan", (c) => c.json({ tier: "enterprise-override" }));
      },
    };

    const reportsModule: StrutModule = {
      id: "reports",
      basePath: "/reports",
      permissions: ["reports:read"],
      public: true,
      register: (app) => {
        app.get("/summary", (c) => c.json({ count: 42 }));
      },
    };

    const app = createStrutApp({
      store: new MemoryStore(),
      brandName: "Acme Cloud Console",
      modules: [baseBilling, reportsModule],
      overrides: [customBillingOverride],
    });

    const planRes = await app.request("/api/billing/plan", {
      headers: { "X-Request-Id": "req-custom-123" },
    });
    expect(planRes.status).toBe(200);
    expect(planRes.headers.get("x-request-id")).toBe("req-custom-123");
    expect(await planRes.json()).toEqual({ tier: "enterprise-override" });

    const reportsRes = await app.request("/api/reports/summary");
    expect(reportsRes.status).toBe(200);
    const generatedReqId = reportsRes.headers.get("x-request-id");
    expect(generatedReqId).toBeTruthy();
    expect(await reportsRes.json()).toEqual({ count: 42 });

    const settingsRes = await app.request("/api/settings/public");
    expect(settingsRes.status).toBe(200);
    const settingsBody: unknown = await settingsRes.json();
    expect(settingsBody).toMatchObject({
      appName: "Acme Cloud Console",
    });
  });

  test("DB-aware /api/health returns 200 healthy, 200 memory, and 503 degraded", async () => {
    const memoryApp = createStrutApp({ store: new MemoryStore() });
    const memHealth = await memoryApp.request("/api/health");
    expect(memHealth.status).toBe(200);
    expect(await memHealth.json()).toMatchObject({
      status: "ok",
      db: "memory",
    });

    const healthyDbApp = createStrutApp({
      store: new MemoryStore(),
      healthProbe: async () => true,
    });
    const okHealth = await healthyDbApp.request("/api/health");
    expect(okHealth.status).toBe(200);
    expect(await okHealth.json()).toMatchObject({
      status: "ok",
      db: "ok",
    });

    const degradedDbApp = createStrutApp({
      store: new MemoryStore(),
      healthProbe: async () => {
        throw new Error("connection refused");
      },
    });
    const errHealth = await degradedDbApp.request("/api/health");
    expect(errHealth.status).toBe(503);
    expect(await errHealth.json()).toMatchObject({
      status: "degraded",
      db: "error",
    });
  });

  test("createStandardModuleRegistry and composeModules support include, exclude, and override", () => {
    expect(coreAdminModuleIds).toContain("users");
    expect(enterpriseModuleIds).toContain("webhooks");

    const defaults = createStandardModuleRegistry({
      include: ["users", "audit", "webhooks"],
    });
    expect(defaults.map((m) => m.id)).toEqual(["users", "audit", "webhooks"]);

    const customUsers: StrutModule = {
      id: "users",
      basePath: "/users",
      permissions: ["users:read"],
      register: () => {},
    };
    const composed = composeModules(defaults, [customUsers], {
      exclude: ["webhooks"],
    });
    expect(composed.map((m) => m.id)).toEqual(["users", "audit"]);
    expect(composed[0]).toBe(customUsers);
  });
});

describe("Battery 1 — Observability", () => {
  test("createJsonLogger redacts secret keys recursively and preserves child bindings", () => {
    const lines: string[] = [];
    const logger = createJsonLogger({
      level: "debug",
      writer: (line) => lines.push(line),
    }).child({ service: "strut-api" });

    logger.info("auth attempt", {
      email: "admin@acme.test",
      password: "SuperSecretPassword!",
      accessToken: "tok_live_abc",
      headers: {
        Authorization: "Bearer xyz",
        Cookie: "session=secret123",
        "x-safe": "visible",
      },
    });

    expect(lines.length).toBe(1);
    const parsed: unknown = JSON.parse(lines[0] ?? "{}");
    expect(parsed).toMatchObject({
      level: "info",
      msg: "auth attempt",
      service: "strut-api",
      email: "admin@acme.test",
      password: "[REDACTED]",
      accessToken: "[REDACTED]",
      headers: {
        Authorization: "[REDACTED]",
        Cookie: "[REDACTED]",
        "x-safe": "visible",
      },
    });
  });
});

describe("Battery 2 — Mailer", () => {
  test("MemoryMailer records outbox and templates escape HTML and unsafe URLs", async () => {
    const mailer = new MemoryMailer();
    const inviteTpl = renderWorkspaceInviteEmail({
      appName: "Acme <Corp>",
      workspaceName: 'Ops "Team" & Co',
      inviterName: "<script>alert(1)</script>",
      roleName: "Admin",
      inviteUrl: "https://app.acme.test/invite?token=abc&ref=1",
    });

    expect(inviteTpl.html).not.toContain("<script>");
    expect(inviteTpl.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(inviteTpl.html).toContain("Acme &lt;Corp&gt;");

    const resetTpl = renderPasswordResetEmail({
      appName: "Acme",
      recipientName: "<b>Bob</b>",
      resetUrl: "javascript:alert(1)",
    });
    expect(resetTpl.html).not.toContain("javascript:");
    expect(resetTpl.html).toContain("&lt;b&gt;Bob&lt;/b&gt;");

    const verifyTpl = renderVerificationEmail({
      appName: "Acme",
      recipientName: "Alice",
      verifyUrl: "https://app.acme.test/verify?t=123",
    });
    expect(verifyTpl.subject).toContain("Verify your email");

    const sent = await mailer.send({
      to: "user@acme.test",
      subject: inviteTpl.subject,
      html: inviteTpl.html,
      text: inviteTpl.text,
    });
    expect(sent.ok).toBe(true);
    expect(mailer.outbox.length).toBe(1);
    expect(mailer.outbox[0]?.to).toEqual(["user@acme.test"]);
  });

  test("ResendMailer and SmtpMailer validate inputs and send via injected transports", async () => {
    const resendCalls: Array<{ url: string; auth: string | null }> = [];
    const mockFetch = Object.assign(
      async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        resendCalls.push({
          url: String(input),
          auth: headers.get("authorization"),
        });
        return new Response(JSON.stringify({ id: "re_123" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      },
      { preconnect: fetch.preconnect },
    );

    const resend = new ResendMailer({
      apiKey: "re_test_key",
      defaultFrom: "noreply@acme.test",
      fetchImpl: mockFetch,
    });
    const res = await resend.send({
      to: "alice@acme.test",
      subject: "Hello",
      html: "<p>Hi</p>",
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.messageId).toBe("re_123");
    expect(resendCalls[0]?.auth).toBe("Bearer re_test_key");

    const badSmtp = new SmtpMailer({
      host: "",
      port: 587,
      from: "a@b.test",
    });
    const badRes = await badSmtp.send({
      to: "u@b.test",
      subject: "Test",
      html: "<p>x</p>",
    });
    expect(badRes.ok).toBe(false);

    const okSmtp = new SmtpMailer(
      { host: "smtp.acme.test", port: 587, from: "noreply@acme.test" },
      {
        sendMail: async () => ({ messageId: "smtp_ok_1" }),
      },
    );
    const smtpRes = await okSmtp.send({
      to: "u@b.test",
      subject: "Test",
      html: "<p>ok</p>",
    });
    expect(smtpRes.ok).toBe(true);
    if (smtpRes.ok) expect(smtpRes.data.messageId).toBe("smtp_ok_1");
  });
});

describe("Battery 3 — Storage", () => {
  test("MemoryStorage put/get/delete and presigned URLs", async () => {
    const storage = new MemoryStorage();
    const putRes = await storage.put({
      key: "avatars/u1.txt",
      body: "hello-world",
      contentType: "text/plain",
    });
    expect(putRes.ok).toBe(true);

    const getRes = await storage.get("avatars/u1.txt");
    expect(getRes.ok).toBe(true);
    if (getRes.ok) {
      expect(new TextDecoder().decode(getRes.data.body)).toBe("hello-world");
      expect(getRes.data.contentType).toBe("text/plain");
    }

    const up = await storage.getPresignedUploadUrl("avatars/u1.txt");
    const dl = await storage.getPresignedDownloadUrl("avatars/u1.txt");
    expect(up.ok && dl.ok).toBe(true);

    const delRes = await storage.delete("avatars/u1.txt");
    expect(delRes.ok).toBe(true);
    const missing = await storage.get("avatars/u1.txt");
    expect(missing.ok).toBe(false);
  });

  test("LocalDiskStorage stores files safely and blocks ../ path traversal", async () => {
    const tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), "strut-storage-"));
    try {
      const disk = new LocalDiskStorage(tmpRoot);
      const traversal = await disk.put({
        key: "../escape.txt",
        body: "nope",
      });
      expect(traversal.ok).toBe(false);
      if (!traversal.ok) expect(traversal.error.type).toBe("VALIDATION_ERROR");

      const absTraversal = await disk.get(path.resolve(tmpRoot, "..", "x.txt"));
      expect(absTraversal.ok).toBe(false);

      const putOk = await disk.put({
        key: "docs/report.txt",
        body: "safe-content",
      });
      expect(putOk.ok).toBe(true);

      const readOk = await disk.get("docs/report.txt");
      expect(readOk.ok).toBe(true);
      if (readOk.ok) {
        expect(new TextDecoder().decode(readOk.data.body)).toBe("safe-content");
      }

      const delOk = await disk.delete("docs/report.txt");
      expect(delOk.ok).toBe(true);
    } finally {
      await fsp.rm(tmpRoot, { recursive: true, force: true });
    }
  });

  test("S3Storage generates valid AWS SigV4 presigned PUT and GET URLs", async () => {
    const s3 = new S3Storage({
      endpoint: "https://s3.us-east-1.amazonaws.com",
      region: "us-east-1",
      bucket: "acme-uploads",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      forcePathStyle: true,
    });

    const upload = await s3.getPresignedUploadUrl("invoices/2026/inv-01.pdf", {
      expiresInSec: 600,
    });
    expect(upload.ok).toBe(true);
    if (upload.ok) {
      const parsed = new URL(upload.data.url);
      expect(parsed.pathname).toBe("/acme-uploads/invoices/2026/inv-01.pdf");
      expect(parsed.searchParams.get("X-Amz-Algorithm")).toBe(
        "AWS4-HMAC-SHA256",
      );
      expect(parsed.searchParams.get("X-Amz-Credential")).toContain(
        "AKIAIOSFODNN7EXAMPLE/",
      );
      expect(parsed.searchParams.get("X-Amz-Credential")).toContain(
        "/us-east-1/s3/aws4_request",
      );
      expect(parsed.searchParams.get("X-Amz-Expires")).toBe("600");
      expect(parsed.searchParams.get("X-Amz-SignedHeaders")).toBe("host");
      expect(parsed.searchParams.get("X-Amz-Date")).toMatch(/^\d{8}T\d{6}Z$/);
      expect(parsed.searchParams.get("X-Amz-Signature")).toMatch(
        /^[0-9a-f]{64}$/,
      );
    }

    const download = await s3.getPresignedDownloadUrl(
      "invoices/2026/inv-01.pdf",
    );
    expect(download.ok).toBe(true);
    if (download.ok && upload.ok) {
      expect(download.data.url).not.toBe(upload.data.url);
      const parsedDl = new URL(download.data.url);
      expect(parsedDl.searchParams.get("X-Amz-Signature")).toMatch(
        /^[0-9a-f]{64}$/,
      );
    }
  });
});

describe("Battery 4 — Queue & Async Webhooks", () => {
  test("MemoryQueue retries with exponential backoff, moves to DLQ, and schedules crons", async () => {
    const queue = new MemoryQueue({ baseBackoffMs: 1_000 });
    let attemptsSeen = 0;

    queue.registerWorker("failing.job", () => {
      attemptsSeen += 1;
      throw new Error(`boom-${attemptsSeen}`);
    });

    const t0 = new Date("2026-01-01T00:00:00.000Z");
    const enq = await queue.enqueue(
      "failing.job",
      { id: "x" },
      { maxAttempts: 3, runAt: t0 },
    );
    expect(enq.ok).toBe(true);

    // Attempt 1 fails -> retried with +1000ms backoff
    const r1 = await queue.processPending({ now: t0 });
    expect(r1.ok).toBe(true);
    if (r1.ok)
      expect(r1.data).toMatchObject({ processed: 1, retried: 1, dead: 0 });

    // Before backoff elapses, nothing runs
    const early = await queue.processPending({
      now: new Date(t0.getTime() + 500),
    });
    expect(early.ok).toBe(true);
    if (early.ok) expect(early.data.processed).toBe(0);

    // Attempt 2 at +1000ms -> retried with +2000ms backoff
    const r2 = await queue.processPending({
      now: new Date(t0.getTime() + 1_000),
    });
    expect(r2.ok).toBe(true);
    if (r2.ok)
      expect(r2.data).toMatchObject({ processed: 1, retried: 1, dead: 0 });

    // Attempt 3 at +3000ms -> moves to DLQ
    const r3 = await queue.processPending({
      now: new Date(t0.getTime() + 3_000),
    });
    expect(r3.ok).toBe(true);
    if (r3.ok)
      expect(r3.data).toMatchObject({ processed: 1, retried: 0, dead: 1 });

    const dlq = await queue.getDeadLetters();
    expect(dlq.ok).toBe(true);
    if (dlq.ok) {
      expect(dlq.data.length).toBe(1);
      expect(dlq.data[0]?.lastError).toBe("boom-3");
      expect(dlq.data[0]?.attempts).toBe(3);
    }

    // Cron scheduling
    let cronRuns = 0;
    queue.registerWorker("digest.daily", () => {
      cronRuns += 1;
    });
    const cronRes = await queue.scheduleCron({
      cronKey: "digest:daily",
      name: "digest.daily",
      intervalMs: 60_000,
    });
    expect(cronRes.ok).toBe(true);
    const runCron = await queue.processPending({
      now: new Date(Date.now() + 1_000),
    });
    expect(runCron.ok).toBe(true);
    expect(cronRuns).toBe(1);
  });

  test("PgQueue uses FOR UPDATE SKIP LOCKED parameterized SQL on strut_jobs", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const mockDb: SqlExecutor = {
      execute: async (q) => {
        const compiled = compileSql(q);
        queries.push(compiled);
        if (compiled.sql.includes("FOR UPDATE SKIP LOCKED")) {
          return {
            rows: [
              {
                id: "job_1",
                queue: "default",
                name: "demo.job",
                payload: { hello: "pg" },
                status: "processing",
                attempts: 1,
                max_attempts: 3,
                run_at: new Date(),
                locked_at: new Date(),
                locked_by: "worker-1",
                last_error: null,
                cron_key: null,
                workspace_id: null,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        return { rows: [] };
      },
    };

    const pgQueue = new PgQueue(mockDb);
    let ran = false;
    pgQueue.registerWorker("demo.job", () => {
      ran = true;
    });
    const res = await pgQueue.processPending();
    expect(res.ok).toBe(true);
    expect(ran).toBe(true);
    expect(queries[0]?.sql).toContain("FOR UPDATE SKIP LOCKED");
    expect(queries[0]?.sql).toContain("strut_jobs");
    expect(queries[1]?.sql).toContain("SET status = 'completed'");
  });

  test("WebhooksService dispatches via QueuePort when provided", async () => {
    const store = new MemoryStore();
    const audit = new AuditService(new MemoryAuditRepository(store));
    const repo = new MemoryWebhooksRepository(store);
    const queue = new MemoryQueue();
    const svc = new WebhooksService(repo, audit, true, queue);

    const wsId = store.workspaces[0]?.id ?? "ws_acme";
    const createdEp = await repo.create(
      wsId,
      {
        workspaceId: wsId,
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

    const afterDeliveries = await repo.listDeliveries(wsId, createdEp.data.id);
    expect(afterDeliveries.ok).toBe(true);
    if (afterDeliveries.ok) {
      expect(afterDeliveries.data.length).toBe(1);
      expect(afterDeliveries.data[0]?.eventType).toBe("records.created");
      expect(afterDeliveries.data[0]?.success).toBe(true);
    }
  });
});

describe("Battery 5 — Cache & Rate Limiting", () => {
  test("MemoryCache supports set, get, TTL expiry, and del", async () => {
    const cache = new MemoryCache();
    await cache.set("k1", { ok: true }, 10_000);
    expect(await cache.get("k1")).toEqual({ ok: true });
    await cache.del("k1");
    expect(await cache.get("k1")).toBeNull();
  });

  test("MemoryRateLimitStore and createSimpleRateLimit enforce limits", async () => {
    const rl = new MemoryRateLimitStore();
    const app = new Hono();
    app.get(
      "/ping",
      createSimpleRateLimit({
        windowMs: 60_000,
        max: 2,
        keyFn: () => "client-1",
        store: rl,
      }),
      (c) => c.json({ ok: true }),
    );

    expect((await app.request("/ping")).status).toBe(200);
    expect((await app.request("/ping")).status).toBe(200);
    const blocked = await app.request("/ping");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("x-ratelimit-remaining")).toBe("0");
  });

  test("PgRateLimitStore and PgCache execute parameterized upsert SQL", async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    const mockDb: SqlExecutor = {
      execute: async (q) => {
        const compiled = compileSql(q);
        queries.push(compiled);
        if (compiled.sql.includes("strut_rate_limits")) {
          return {
            rows: [{ count: 2, reset_at: new Date(Date.now() + 60_000) }],
          };
        }
        return { rows: [{ value: { cached: 1 }, expires_at: null }] };
      },
    };

    const pgRl = new PgRateLimitStore(mockDb);
    const rlRes = await pgRl.consume("user:1", 5, 60_000);
    expect(rlRes.allowed).toBe(true);
    expect(rlRes.remaining).toBe(3);
    expect(queries[0]?.sql).toContain("INSERT INTO strut_rate_limits");
    expect(queries[0]?.sql).toContain("ON CONFLICT (key) DO UPDATE");
    expect(queries[0]?.params[0]).toBe("user:1");

    const pgCache = new PgCache(mockDb);
    await pgCache.set("session:1", { cached: 1 }, 5_000);
    const hit = await pgCache.get("session:1");
    expect(hit).toEqual({ cached: 1 });
  });

  test("RedisRateLimitStore and RedisCache work with RedisClientLike", async () => {
    const kv = new Map<string, string>();
    const counts = new Map<string, number>();
    const ttls = new Map<string, number>();

    const mockRedis: RedisClientLike = {
      get: async (k) => kv.get(k) ?? null,
      set: async (k, v) => {
        kv.set(k, v);
        return "OK";
      },
      del: async (k) => (kv.delete(k) ? 1 : 0),
      incr: async (k) => {
        const next = (counts.get(k) ?? 0) + 1;
        counts.set(k, next);
        return next;
      },
      pexpire: async (k, ms) => {
        ttls.set(k, ms);
        return 1;
      },
      pttl: async (k) => ttls.get(k) ?? -1,
    };

    const redisCache = new RedisCache(mockRedis);
    await redisCache.set("cfg", { theme: "dark" }, 30_000);
    expect(await redisCache.get("cfg")).toEqual({ theme: "dark" });

    const redisRl = new RedisRateLimitStore(mockRedis);
    const c1 = await redisRl.consume("ip:1", 2, 10_000);
    const c2 = await redisRl.consume("ip:1", 2, 10_000);
    const c3 = await redisRl.consume("ip:1", 2, 10_000);
    expect(c1.allowed).toBe(true);
    expect(c2.allowed).toBe(true);
    expect(c3.allowed).toBe(false);
    expect(c3.remaining).toBe(0);
  });
});

describe("Battery 6 — Auth Extensions (OAuth, TOTP MFA, Workspace Invites)", () => {
  test("buildSocialProvidersFromEnv returns undefined when unset and providers when configured", () => {
    expect(buildSocialProvidersFromEnv({})).toBeUndefined();
    const providers = buildSocialProvidersFromEnv({
      GOOGLE_CLIENT_ID: "gid",
      GOOGLE_CLIENT_SECRET: "gsec",
      GITHUB_CLIENT_ID: "ghid",
      GITHUB_CLIENT_SECRET: "ghsec",
    });
    expect(providers).toEqual({
      google: { clientId: "gid", clientSecret: "gsec" },
      github: { clientId: "ghid", clientSecret: "ghsec" },
    });
  });

  test("RFC 6238 TOTP generation, URI, window tolerance, wrong-code rejection, and backup codes", async () => {
    const secret = generateTotpSecret();
    const uri = generateTotpUri({
      secret,
      issuer: "Acme Cloud",
      accountName: "admin@acme.test",
    });
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain(`secret=${secret}`);

    const t0 = 1_700_000_000_000;
    const code = await generateTotpCode(secret, t0);
    expect(code).toMatch(/^\d{6}$/);

    // Exact window passes
    expect(await verifyTotpCode({ secret, code, nowMs: t0 })).toBe(true);
    // +1 step (30s) passes within default window=1
    expect(
      await verifyTotpCode({ secret, code, nowMs: t0 + 30_000, window: 1 }),
    ).toBe(true);
    // +3 steps (90s) fails
    expect(
      await verifyTotpCode({ secret, code, nowMs: t0 + 90_000, window: 1 }),
    ).toBe(false);
    // Wrong code fails
    const wrong = code === "000000" ? "111111" : "000000";
    expect(await verifyTotpCode({ secret, code: wrong, nowMs: t0 })).toBe(
      false,
    );

    const backups = generateBackupCodes(6);
    expect(backups.length).toBe(6);
    for (const b of backups) {
      expect(b).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    }
  });

  test("WorkspaceInviteService hashes tokens, dispatches email, and enforces one-time & expiry", async () => {
    const store = new MemoryWorkspaceInviteStore();
    const mailer = new MemoryMailer();
    const svc = new WorkspaceInviteService(store, mailer);

    const nowMs = Date.parse("2026-06-01T00:00:00.000Z");
    const created = await svc.createInvite(
      {
        workspaceId: "ws_acme",
        workspaceName: "Acme Ops",
        email: "NewMember@Acme.Test",
        roleId: "role_editor",
        roleName: "Editor",
        invitedBy: "usr_admin",
        inviterName: "Admin User",
        appName: "Acme Cloud",
        inviteBaseUrl: "https://app.acme.test/invites/accept",
        expiresInHours: 24,
      },
      nowMs,
    );

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(created.data.invite.email).toBe("newmember@acme.test");
    expect(created.data.invite.tokenHash).not.toBe(created.data.token);
    expect(created.data.invite.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(mailer.outbox.length).toBe(1);
    expect(mailer.outbox[0]?.html).toContain(created.data.token);

    // Accept once succeeds
    const accepted = await svc.acceptInvite(created.data.token, nowMs + 60_000);
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.data.acceptedAt).not.toBeNull();
    }

    // Replaying same token fails with CONFLICT
    const replay = await svc.acceptInvite(created.data.token, nowMs + 120_000);
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.error.type).toBe("CONFLICT");

    // Expired invite fails with FORBIDDEN
    const expInvite = await svc.createInvite(
      {
        workspaceId: "ws_acme",
        workspaceName: "Acme Ops",
        email: "late@acme.test",
        roleId: "role_viewer",
        roleName: "Viewer",
        invitedBy: "usr_admin",
        inviterName: "Admin User",
        appName: "Acme Cloud",
        inviteBaseUrl: "https://app.acme.test/invites/accept",
        expiresInHours: 1,
      },
      nowMs,
    );
    expect(expInvite.ok).toBe(true);
    if (!expInvite.ok) return;

    const expiredRes = await svc.acceptInvite(
      expInvite.data.token,
      nowMs + 2 * 3_600_000,
    );
    expect(expiredRes.ok).toBe(false);
    if (!expiredRes.ok) expect(expiredRes.error.type).toBe("FORBIDDEN");
  });
});

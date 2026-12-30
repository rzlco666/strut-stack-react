import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { withSystemDb } from "@strut/db";
import { approvalRequests } from "@strut/db/schema";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { handleApiError } from "../lib/respond";
import {
  apiJson,
  bindPgliteApp,
  clearAuthUserCacheForTests,
  createPgliteTestHooks,
  signInSeed,
  testApp,
  testDb,
} from "../testing/test-kit";

const prevEnv = process.env.APPROVAL_DECISION_POLICIES;
process.env.APPROVAL_DECISION_POLICIES = JSON.stringify({
  records: { requireNoteOn: ["rejected"], noteMinLength: 3 },
});

afterAll(() => {
  if (prevEnv === undefined) {
    delete process.env.APPROVAL_DECISION_POLICIES;
  } else {
    process.env.APPROVAL_DECISION_POLICIES = prevEnv;
  }
});

beforeEach(() => {
  clearAuthUserCacheForTests();
});

const hooks = createPgliteTestHooks();
bindPgliteApp(hooks);

describe("POST /api/approvals/:id/decide HTTP policy enforcement (PGlite)", () => {
  test("GET /api/approvals/policies serves authoritative server policy", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "platformAdmin");
    const { res, data } = await apiJson<{
      policies: Record<
        string,
        { requireNoteOn?: string[]; noteMinLength?: number }
      >;
    }>(app, "/api/approvals/policies", { cookie });
    expect(res.status).toBe(200);
    expect(data.policies.records).toEqual({
      requireNoteOn: ["rejected"],
      noteMinLength: 3,
    });
  });

  test("missing, whitespace, and 2-char notes return 400 and leave DB pending; valid note trims and persists", async () => {
    const app = testApp();
    const requesterCookie = await signInSeed(app, "acmeAdmin");
    const approverCookie = await signInSeed(app, "platformAdmin");

    const { res: createRes, data: created } = await apiJson<{
      id: string;
      status: string;
    }>(app, "/api/approvals", {
      method: "POST",
      cookie: approverCookie,
      body: {
        title: "Policy check approval",
        type: "record.release",
        priority: "medium",
        targetResource: "records",
        targetId: "rec_policy_test",
        slaHours: 24,
      },
    });
    expect(createRes.status).toBe(201);
    const approvalId = created?.id ?? "";
    expect(approvalId.length).toBeGreaterThan(0);

    for (const payload of [
      { decision: "rejected" },
      { decision: "rejected", decisionNote: "   " },
      { decision: "rejected", decisionNote: "ab" },
    ]) {
      const { res, data } = await apiJson<{ error?: { code?: string } }>(
        app,
        `/api/approvals/${approvalId}/decide`,
        {
          method: "POST",
          cookie: requesterCookie,
          body: payload,
        },
      );
      expect(res.status).toBe(400);
      expect(data.error?.code).toBe("VALIDATION_ERROR");

      const row = await withSystemDb(testDb(), async (tx) => {
        const [found] = await tx
          .select({ status: approvalRequests.status })
          .from(approvalRequests)
          .where(eq(approvalRequests.id, approvalId));
        return found;
      });
      expect(row?.status).toBe("pending");
    }

    const { res: okRes, data: decided } = await apiJson<{
      status: string;
      decisionNote: string | null;
    }>(app, `/api/approvals/${approvalId}/decide`, {
      method: "POST",
      cookie: requesterCookie,
      body: { decision: "rejected", decisionNote: "  Incomplete docs  " },
    });
    expect(okRes.status).toBe(200);
    expect(decided?.status).toBe("rejected");
    expect(decided?.decisionNote).toBe("Incomplete docs");
  });

  test("unauthenticated GET /api/approvals/policies returns 401", async () => {
    const app = testApp();
    const res = await app.request("/api/approvals/policies");
    expect(res.status).toBe(401);
  });

  test("malformed JSON and empty body on POST /api/approvals/:id/decide return 400 standard envelope", async () => {
    const app = testApp();
    const cookie = await signInSeed(app, "acmeAdmin");
    const malformed = await app.request("/api/approvals/apr_fake/decide", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: "{not valid json",
    });
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
      },
    });

    const empty = await app.request("/api/approvals/apr_fake/decide", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: "",
    });
    expect(empty.status).toBe(400);
    expect(await empty.json()).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
      },
    });
  });

  test("5xx HTTPException maps to generic 500 INTERNAL_ERROR without leaking message", async () => {
    const app = new Hono();
    app.onError(handleApiError);
    app.get("/boom", () => {
      throw new HTTPException(502, { message: "secret upstream failure" });
    });
    const res = await app.request("/boom");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
      },
    });
  });

  test("API startup fails with non-zero exit code when APPROVAL_DECISION_POLICIES is malformed", async () => {
    const proc = Bun.spawn(
      [
        "bun",
        "-e",
        'import { createDefaultModules } from "./packages/api/src/modules/registry.ts"; createDefaultModules({ db: {} as never, auth: {} as never, mailer: {} as never, storage: {} as never, queue: {} as never, rateLimiter: {} as never, cache: {} as never, telemetry: {} as never });',
      ],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          APPROVAL_DECISION_POLICIES: "{malformed",
        },
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const exitCode = await proc.exited;
    expect(exitCode).not.toBe(0);
  });
});

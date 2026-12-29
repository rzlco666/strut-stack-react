import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { withSystemDb } from "@strut/db";
import { approvalRequests } from "@strut/db/schema";
import { eq } from "drizzle-orm";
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
});

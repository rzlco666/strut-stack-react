import { describe, expect, test } from "bun:test";
import { parseApprovalDecisionPolicies } from "@strut/core";
import { ApprovalsService } from "../modules/approvals/application/approvals.service";
import type { ApprovalsRepository } from "../modules/approvals/domain/approvals.port";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../shared/ports";

function makeInMemoryApprovalsEnv() {
  const store = new Map<
    string,
    {
      id: string;
      workspaceId: string;
      code: string;
      title: string;
      type: string;
      status: "pending" | "approved" | "rejected" | "changes_requested";
      priority: "low" | "medium" | "high" | "critical";
      targetResource: string;
      targetId: string;
      requesterId: string;
      requesterName: string;
      assigneeRoleId: string;
      decisionNote: string | null;
      decidedBy: string | null;
      decidedAt: string | null;
      slaDueAt: string | null;
      payloadBefore: Record<string, unknown> | null;
      payloadAfter: Record<string, unknown> | null;
      createdAt: string;
      updatedAt: string;
    }
  >();
  const auditEvents: unknown[] = [];

  const seed = (id: string, workspaceId: string, requesterId: string) => {
    const now = new Date().toISOString();
    store.set(id, {
      id,
      workspaceId,
      code: `APR-${id}`,
      title: "Admission review",
      type: "admission.review",
      status: "pending",
      priority: "medium",
      targetResource: "admissions",
      targetId: "adm_1",
      requesterId,
      requesterName: "Requester",
      assigneeRoleId: "role_approver",
      decisionNote: null,
      decidedBy: null,
      decidedAt: null,
      slaDueAt: null,
      payloadBefore: null,
      payloadAfter: null,
      createdAt: now,
      updatedAt: now,
    });
  };

  const repo: ApprovalsRepository = {
    async list(wsId) {
      return {
        ok: true,
        data: [...store.values()].filter((r) => r.workspaceId === wsId),
      };
    },
    async findById(wsId, id) {
      const row = store.get(id);
      if (!row || row.workspaceId !== wsId) return { ok: true, data: null };
      return { ok: true, data: { ...row } };
    },
    async create() {
      throw new Error("not used");
    },
    async decide(wsId, id, input, decidedBy) {
      const row = store.get(id);
      if (!row || row.workspaceId !== wsId || row.status !== "pending") {
        return { ok: true, data: null };
      }
      const next = {
        ...row,
        status: input.decision,
        decisionNote: input.decisionNote ?? null,
        decidedBy,
        decidedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.set(id, next);
      return { ok: true, data: { ...next } };
    },
  };

  const audit: AuditLogger = {
    async log(entry) {
      auditEvents.push(entry);
      return { ok: true, data: undefined };
    },
  };

  const notifications: NotificationDispatcher = {
    async dispatch() {
      return { ok: true, data: undefined };
    },
  };

  const wsSummary = {
    id: "ws_1",
    slug: "ws-1",
    name: "Workspace 1",
    status: "active" as const,
    plan: "enterprise" as const,
    region: "us-east-1",
    roleNames: ["Approver"],
  };

  const actor: AuthContextUser = {
    id: "user_approver",
    email: "approver@example.test",
    name: "Approver",
    status: "active",
    isPlatformAdmin: false,
    activeWorkspaceId: "ws_1",
    activeWorkspace: wsSummary,
    workspaces: [wsSummary],
    roles: [{ id: "role_approver", slug: "approver", name: "Approver" }],
    groups: [],
    permissions: ["approvals:read", "approvals:decide"],
    maintenanceMode: false,
    sessionId: "sess_1",
  };

  return { store, auditEvents, seed, repo, audit, notifications, actor };
}

describe("ApprovalsService server-side approvalDecisionPolicies", () => {
  test("rejects missing, whitespace-only, and 2-char notes and keeps row pending with no audit side effects", async () => {
    const env = makeInMemoryApprovalsEnv();
    env.seed("1", "ws_1", "user_requester");
    const policy = parseApprovalDecisionPolicies({
      admissions: { requireNoteOn: ["rejected"], noteMinLength: 3 },
    });
    const service = new ApprovalsService(
      env.repo,
      env.audit,
      env.notifications,
      undefined,
      undefined,
      undefined,
      policy,
    );

    const missing = await service.decide(env.actor, "1", {
      decision: "rejected",
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.type).toBe("VALIDATION_ERROR");
    expect(env.store.get("1")?.status).toBe("pending");
    expect(env.auditEvents.length).toBe(0);

    const whitespace = await service.decide(env.actor, "1", {
      decision: "rejected",
      decisionNote: "   ",
    });
    expect(whitespace.ok).toBe(false);
    if (!whitespace.ok) expect(whitespace.error.type).toBe("VALIDATION_ERROR");
    expect(env.store.get("1")?.status).toBe("pending");
    expect(env.auditEvents.length).toBe(0);

    const tooShort = await service.decide(env.actor, "1", {
      decision: "rejected",
      decisionNote: "ab",
    });
    expect(tooShort.ok).toBe(false);
    if (!tooShort.ok) expect(tooShort.error.type).toBe("VALIDATION_ERROR");
    expect(env.store.get("1")?.status).toBe("pending");
    expect(env.auditEvents.length).toBe(0);

    const valid = await service.decide(env.actor, "1", {
      decision: "rejected",
      decisionNote: "  Incomplete docs  ",
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.status).toBe("rejected");
      expect(valid.data.decisionNote).toBe("Incomplete docs");
    }
    expect(env.auditEvents.length).toBe(1);
  });

  test("preserves legacy behavior when no policy is configured and keeps self-decision/tenant isolation intact", async () => {
    const env = makeInMemoryApprovalsEnv();
    env.seed("2", "ws_1", "user_requester");
    env.seed("3", "ws_1", "user_approver");
    env.seed("4", "ws_2", "user_other");
    const service = new ApprovalsService(
      env.repo,
      env.audit,
      env.notifications,
    );

    const legacy = await service.decide(env.actor, "2", {
      decision: "rejected",
    });
    expect(legacy.ok).toBe(true);
    if (legacy.ok) expect(legacy.data.status).toBe("rejected");

    const selfDecide = await service.decide(env.actor, "3", {
      decision: "approved",
    });
    expect(selfDecide.ok).toBe(false);
    if (!selfDecide.ok) expect(selfDecide.error.type).toBe("FORBIDDEN");

    const crossTenant = await service.decide(env.actor, "4", {
      decision: "approved",
    });
    expect(crossTenant.ok).toBe(false);
    if (!crossTenant.ok) expect(crossTenant.error.type).toBe("NOT_FOUND");
  });
});

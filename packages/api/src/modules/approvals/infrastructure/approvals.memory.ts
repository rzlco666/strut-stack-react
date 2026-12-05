import {
  type ApprovalItem,
  type CreateApprovalInput,
  type DecideApprovalInput,
  ok,
  type Result,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { ApprovalsRepository } from "../domain/approvals.port";

function approvalPrefix(workspaceId: string): string {
  if (workspaceId === "ws_acme") return "ACM";
  if (workspaceId === "ws_nova") return "NOV";
  if (workspaceId === "ws_karya") return "KRY";
  return (
    workspaceId
      .replace(/^ws_/, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase() || "STR"
  );
}

export class MemoryApprovalsRepository implements ApprovalsRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(
    workspaceId: string,
    filters: { status?: string },
  ): Promise<Result<ApprovalItem[], DbError>> {
    const items = this.store.approvals
      .filter((a) => {
        if (a.workspaceId !== workspaceId) return false;
        if (
          filters.status &&
          filters.status !== "all" &&
          a.status !== filters.status
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return ok(items);
  }

  async findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    return ok(
      this.store.approvals.find(
        (a) => a.workspaceId === workspaceId && a.id === id,
      ) ?? null,
    );
  }

  async create(
    workspaceId: string,
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>> {
    const now = new Date().toISOString();
    const seq = (this.store.approvalSeqByWs.get(workspaceId) ?? 0) + 1;
    this.store.approvalSeqByWs.set(workspaceId, seq);
    const adminRole = this.store.roles.find(
      (r) => r.workspaceId === workspaceId && r.slug === "tenant_admin",
    );
    const item: ApprovalItem = {
      id: `apr_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      code: `APR-${approvalPrefix(workspaceId)}-${String(seq).padStart(3, "0")}`,
      title: input.title,
      type: input.type,
      status: "pending",
      priority: input.priority,
      requesterId: requester.id,
      requesterName: requester.name,
      assigneeRoleId: input.assigneeRoleId ?? adminRole?.id ?? "",
      targetResource: input.targetResource,
      targetId: input.targetId,
      payloadBefore: input.payloadBefore ?? null,
      payloadAfter: input.payloadAfter ?? null,
      decisionNote: null,
      decidedBy: null,
      decidedAt: null,
      slaDueAt: new Date(
        Date.now() +
          Math.min(720, Math.max(1, input.slaHours ?? 24)) * 3600_000,
      ).toISOString(),
      createdAt: now,
      updatedAt: now,
    };
    this.store.approvals.unshift(item);
    return ok(item);
  }

  async decide(
    workspaceId: string,
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    const idx = this.store.approvals.findIndex(
      (a) => a.workspaceId === workspaceId && a.id === id,
    );
    if (idx === -1) return ok(null);
    const cur = this.store.approvals[idx];
    if (cur?.status !== "pending") return ok(null);
    const now = new Date().toISOString();
    const next: ApprovalItem = {
      ...cur,
      status: input.decision,
      decisionNote: input.decisionNote ?? null,
      decidedBy,
      decidedAt: now,
      updatedAt: now,
    };
    this.store.approvals[idx] = next;
    return ok(next);
  }
}

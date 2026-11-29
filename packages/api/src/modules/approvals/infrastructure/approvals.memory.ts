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

export class MemoryApprovalsRepository implements ApprovalsRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(filters: {
    status?: string;
    workspaceId?: string;
  }): Promise<Result<ApprovalItem[], DbError>> {
    return ok(
      this.store.approvals
        .filter((a) =>
          !filters.status || filters.status === "all"
            ? true
            : a.status === filters.status,
        )
        .filter((a) =>
          !filters.workspaceId || filters.workspaceId === "all"
            ? true
            : a.workspaceId === filters.workspaceId,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async findById(id: string): Promise<Result<ApprovalItem | null, DbError>> {
    return ok(this.store.approvals.find((a) => a.id === id) ?? null);
  }

  async create(
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>> {
    this.store.approvalSeq += 1;
    const now = new Date();
    const created: ApprovalItem = {
      id: `apr_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId: input.workspaceId,
      code: `APR-${this.store.approvalSeq}`,
      title: input.title,
      type: input.type,
      status: "pending",
      priority: input.priority,
      requesterId: requester.id,
      requesterName: requester.name,
      assigneeRoleId: input.assigneeRoleId,
      targetResource: input.targetResource,
      targetId: input.targetId,
      payloadBefore: input.payloadBefore ?? null,
      payloadAfter: input.payloadAfter ?? null,
      decisionNote: null,
      decidedBy: null,
      decidedAt: null,
      slaDueAt: new Date(
        now.getTime() + input.slaHours * 3600_000,
      ).toISOString(),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    this.store.approvals.unshift(created);
    return ok(created);
  }

  async decide(
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    const idx = this.store.approvals.findIndex((a) => a.id === id);
    const existing = idx >= 0 ? this.store.approvals[idx] : undefined;
    if (!existing) return ok(null);
    const now = new Date().toISOString();
    const updated: ApprovalItem = {
      ...existing,
      status: input.decision,
      decisionNote: input.decisionNote ?? null,
      decidedBy,
      decidedAt: now,
      updatedAt: now,
    };
    this.store.approvals[idx] = updated;
    return ok(updated);
  }
}

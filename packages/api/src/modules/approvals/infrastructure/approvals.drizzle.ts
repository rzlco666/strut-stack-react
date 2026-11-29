import type {
  ApprovalItem,
  CreateApprovalInput,
  DecideApprovalInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { approvalRequests } from "@strut/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import type { ApprovalsRepository } from "../domain/approvals.port";

function mapApproval(r: typeof approvalRequests.$inferSelect): ApprovalItem {
  return {
    ...r,
    status: r.status as ApprovalItem["status"],
    priority: r.priority as ApprovalItem["priority"],
    decidedAt: r.decidedAt?.toISOString() ?? null,
    slaDueAt: r.slaDueAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class DrizzleApprovalsRepository implements ApprovalsRepository {
  constructor(private readonly db: StrutDb) {}

  async list(filters: { status?: string; workspaceId?: string }) {
    const conds = [];
    if (filters.status && filters.status !== "all") {
      conds.push(eq(approvalRequests.status, filters.status));
    }
    if (filters.workspaceId && filters.workspaceId !== "all") {
      conds.push(eq(approvalRequests.workspaceId, filters.workspaceId));
    }
    const rows = await this.db
      .select()
      .from(approvalRequests)
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(desc(approvalRequests.createdAt))
      .limit(100);
    return rows.map(mapApproval);
  }

  async findById(id: string) {
    const [row] = await this.db
      .select()
      .from(approvalRequests)
      .where(eq(approvalRequests.id, id));
    return row ? mapApproval(row) : null;
  }

  async create(
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ) {
    const slaDueAt = new Date(Date.now() + input.slaHours * 3600_000);
    const created = await this.db.transaction(async (tx) => {
      const [maxRow] = await tx
        .select({
          maxSeq: sql<number>`coalesce(max(cast(substring(${approvalRequests.code} from 5) as integer)), 1000)::int`,
        })
        .from(approvalRequests);
      const code = `APR-${(maxRow?.maxSeq ?? 1000) + 1}`;
      const [row] = await tx
        .insert(approvalRequests)
        .values({
          id: `apr_${crypto.randomUUID().slice(0, 8)}`,
          code,
          workspaceId: input.workspaceId,
          title: input.title,
          type: input.type,
          priority: input.priority,
          requesterId: requester.id,
          requesterName: requester.name,
          assigneeRoleId: input.assigneeRoleId,
          targetResource: input.targetResource,
          targetId: input.targetId,
          payloadBefore: input.payloadBefore ?? null,
          payloadAfter: input.payloadAfter ?? null,
          slaDueAt,
        })
        .returning();
      return row;
    });
    if (!created) throw new Error("Failed to insert approval");
    return mapApproval(created);
  }

  async decide(id: string, input: DecideApprovalInput, decidedBy: string) {
    const now = new Date();
    const [updated] = await this.db
      .update(approvalRequests)
      .set({
        status: input.decision,
        decisionNote: input.decisionNote ?? null,
        decidedBy,
        decidedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(approvalRequests.id, id),
          eq(approvalRequests.status, "pending"),
        ),
      )
      .returning();
    return updated ? mapApproval(updated) : null;
  }
}

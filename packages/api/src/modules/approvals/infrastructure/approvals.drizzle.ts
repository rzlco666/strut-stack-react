import type {
  ApprovalItem,
  CreateApprovalInput,
  DecideApprovalInput,
  Result,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { approvalRequests } from "@strut/db/schema";
import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { ApprovalsRepository } from "../domain/approvals.port";

function mapApproval(r: typeof approvalRequests.$inferSelect): ApprovalItem {
  return {
    ...r,
    decidedAt: r.decidedAt?.toISOString() ?? null,
    slaDueAt: r.slaDueAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class DrizzleApprovalsRepository implements ApprovalsRepository {
  constructor(private readonly db: StrutDb) {}

  async list(filters: {
    status?: string;
    workspaceId?: string;
  }): Promise<Result<ApprovalItem[], DbError>> {
    const conds: SQL[] = [];
    const APPROVAL_STATUSES = [
      "pending",
      "approved",
      "rejected",
      "changes_requested",
    ] as const;
    const validStatus = APPROVAL_STATUSES.find((s) => s === filters.status);
    if (validStatus) {
      conds.push(eq(approvalRequests.status, validStatus));
    }
    if (filters.workspaceId && filters.workspaceId !== "all") {
      conds.push(eq(approvalRequests.workspaceId, filters.workspaceId));
    }
    return dbTry(async () => {
      const rows = await this.db
        .select()
        .from(approvalRequests)
        .where(conds.length > 0 ? and(...conds) : undefined)
        .orderBy(desc(approvalRequests.createdAt))
        .limit(100);
      return rows.map(mapApproval);
    });
  }

  async findById(id: string): Promise<Result<ApprovalItem | null, DbError>> {
    return dbTry(async () => {
      const [row] = await this.db
        .select()
        .from(approvalRequests)
        .where(eq(approvalRequests.id, id));
      return row ? mapApproval(row) : null;
    });
  }

  async create(
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>> {
    const slaDueAt = new Date(Date.now() + input.slaHours * 3600_000);
    return dbTry(async () => {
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
    });
  }

  async decide(
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    const now = new Date();
    return dbTry(async () => {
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
    });
  }
}

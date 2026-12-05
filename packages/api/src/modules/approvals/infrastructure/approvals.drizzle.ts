import type {
  ApprovalItem,
  CreateApprovalInput,
  DecideApprovalInput,
  Result,
} from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import { approvalRequests, roles } from "@strut/db/schema";
import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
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

function mapApproval(r: typeof approvalRequests.$inferSelect): ApprovalItem {
  return {
    id: r.id,
    workspaceId: r.workspaceId,
    code: r.code,
    title: r.title,
    type: r.type,
    status: r.status,
    priority: r.priority,
    requesterId: r.requesterId,
    requesterName: r.requesterName,
    assigneeRoleId: r.assigneeRoleId,
    targetResource: r.targetResource,
    targetId: r.targetId,
    payloadBefore: r.payloadBefore,
    payloadAfter: r.payloadAfter,
    decisionNote: r.decisionNote,
    decidedBy: r.decidedBy,
    decidedAt: r.decidedAt ? r.decidedAt.toISOString() : null,
    slaDueAt: r.slaDueAt ? r.slaDueAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class DrizzleApprovalsRepository implements ApprovalsRepository {
  constructor(private readonly db: StrutDb) {}

  async list(
    workspaceId: string,
    filters: { status?: string },
  ): Promise<Result<ApprovalItem[], DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const conds: SQL[] = [eq(approvalRequests.workspaceId, workspaceId)];
        if (filters.status && filters.status !== "all") {
          conds.push(
            eq(
              approvalRequests.status,
              filters.status as ApprovalItem["status"],
            ),
          );
        }
        const rows = await tx
          .select()
          .from(approvalRequests)
          .where(and(...conds))
          .orderBy(desc(approvalRequests.createdAt))
          .limit(100);
        return rows.map(mapApproval);
      }),
    );
  }

  async findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [r] = await tx
          .select()
          .from(approvalRequests)
          .where(
            and(
              eq(approvalRequests.workspaceId, workspaceId),
              eq(approvalRequests.id, id),
            ),
          );
        return r ? mapApproval(r) : null;
      }),
    );
  }

  async create(
    workspaceId: string,
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [maxRow] = await tx
          .select({
            maxNum: sql<number>`coalesce(max(nullif(regexp_replace(${approvalRequests.code}, '[^0-9]', '', 'g'), '')::int), 0)`,
          })
          .from(approvalRequests)
          .where(eq(approvalRequests.workspaceId, workspaceId));
        const code = `APR-${approvalPrefix(workspaceId)}-${String((maxRow?.maxNum ?? 0) + 1).padStart(3, "0")}`;
        let assigneeRoleId = input.assigneeRoleId;
        if (!assigneeRoleId) {
          const [adminRole] = await tx
            .select({ id: roles.id })
            .from(roles)
            .where(
              and(
                eq(roles.workspaceId, workspaceId),
                eq(roles.slug, "tenant_admin"),
              ),
            );
          assigneeRoleId = adminRole?.id ?? "";
        }
        const [row] = await tx
          .insert(approvalRequests)
          .values({
            id: `apr_${crypto.randomUUID().slice(0, 8)}`,
            workspaceId,
            code,
            title: input.title,
            type: input.type,
            status: "pending",
            priority: input.priority,
            requesterId: requester.id,
            requesterName: requester.name,
            assigneeRoleId,
            targetResource: input.targetResource,
            targetId: input.targetId,
            payloadBefore: input.payloadBefore ?? null,
            payloadAfter: input.payloadAfter ?? null,
            slaDueAt: new Date(
              Date.now() +
                Math.min(720, Math.max(1, input.slaHours ?? 24)) * 3600_000,
            ),
          })
          .returning();
        if (!row) throw new Error("Failed to create approval");
        return mapApproval(row);
      }),
    );
  }

  async decide(
    workspaceId: string,
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const now = new Date();
        const [row] = await tx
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
              eq(approvalRequests.workspaceId, workspaceId),
              eq(approvalRequests.id, id),
              eq(approvalRequests.status, "pending"),
            ),
          )
          .returning();
        return row ? mapApproval(row) : null;
      }),
    );
  }
}

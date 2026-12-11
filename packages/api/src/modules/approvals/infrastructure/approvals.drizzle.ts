import type {
  ApprovalItem,
  ApprovalsListQuery,
  CreateApprovalInput,
  DecideApprovalInput,
  Result,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";
import { err, ok } from "@strut/core";
import { type StrutDb, type StrutTx, withTenantDb } from "@strut/db";
import { approvalRequests, roles, workspaces } from "@strut/db/schema";
import { and, desc, eq, type SQL, sql } from "drizzle-orm";
import { type DbError, mapDbException } from "../../../lib/domain-error";
import { workspaceRecordPrefix } from "../../../lib/sql-helpers";
import { tenantDbRead } from "../../../lib/tenant-write";
import {
  findRecordOnTx,
  updateRecordOnTx,
} from "../../records/infrastructure/records.drizzle";
import type {
  ApprovalDecideError,
  ApprovalDecideRecordApply,
  ApprovalsRepository,
} from "../domain/approvals.port";

function recordMatchesPayloadBefore(
  record: StrutRecord,
  before: Record<string, unknown>,
): boolean {
  for (const [key, value] of Object.entries(before)) {
    const current = record[key as keyof StrutRecord];
    if (JSON.stringify(current) !== JSON.stringify(value)) {
      return false;
    }
  }
  return true;
}

class ApprovalStaleRecordError extends Error {
  constructor() {
    super("Record changed since approval was requested");
  }
}

class ApprovalRecordNotFoundError extends Error {
  constructor() {
    super("Target record not found");
  }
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
    filters: ApprovalsListQuery,
  ): Promise<Result<ApprovalItem[], DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const conds: SQL[] = [eq(approvalRequests.workspaceId, workspaceId)];
      if (filters.status) {
        conds.push(eq(approvalRequests.status, filters.status));
      }
      const rows = await tx
        .select()
        .from(approvalRequests)
        .where(and(...conds))
        .orderBy(desc(approvalRequests.createdAt), desc(approvalRequests.id))
        .limit(100);
      return rows.map(mapApproval);
    });
  }

  async findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<ApprovalItem | null, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
    });
  }

  async create(
    workspaceId: string,
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>> {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const [seqRow] = await tx
        .update(workspaces)
        .set({
          approvalNextSeq: sql`${workspaces.approvalNextSeq} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(workspaces.id, workspaceId))
        .returning({ seq: workspaces.approvalNextSeq });
      const seq = seqRow?.seq ?? 1;
      const code = `APR-${workspaceRecordPrefix(workspaceId)}-${String(seq).padStart(3, "0")}`;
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
    });
  }

  async decide(
    workspaceId: string,
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
    applyRecord?: ApprovalDecideRecordApply,
  ): Promise<Result<ApprovalItem | null, ApprovalDecideError>> {
    async function applyApprovedRecordOnTx(
      tx: StrutTx,
      workspaceId: string,
      row: typeof approvalRequests.$inferSelect,
      applyRecord: { recordId: string; patch: UpdateRecordInput },
    ): Promise<void> {
      const payloadBefore = row.payloadBefore as Record<string, unknown> | null;
      if (payloadBefore && Object.keys(payloadBefore).length > 0) {
        const rec = await findRecordOnTx(tx, workspaceId, applyRecord.recordId);
        if (!rec) throw new ApprovalRecordNotFoundError();
        if (!recordMatchesPayloadBefore(rec, payloadBefore)) {
          throw new ApprovalStaleRecordError();
        }
      }
      const applied = await updateRecordOnTx(
        tx,
        workspaceId,
        applyRecord.recordId,
        applyRecord.patch,
      );
      if (!applied) throw new ApprovalRecordNotFoundError();
    }

    try {
      const data = await withTenantDb(this.db, workspaceId, async (tx) => {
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
        if (!row) return null;
        if (applyRecord) {
          await applyApprovedRecordOnTx(tx, workspaceId, row, applyRecord);
        }
        return mapApproval(row);
      });
      return ok(data);
    } catch (e) {
      if (e instanceof ApprovalStaleRecordError) {
        return err({ type: "CONFLICT", message: e.message } as const);
      }
      if (e instanceof ApprovalRecordNotFoundError) {
        return err({ type: "NOT_FOUND", message: e.message } as const);
      }
      return mapDbException(e);
    }
  }
}

import type { AuditQuery } from "@strut/core";
import { type StrutDb, withTenantScope } from "@strut/db";
import { auditLogs } from "@strut/db/schema";
import { and, desc, eq, getTableColumns, type SQL, sql } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import {
  createdAtRangeConditions,
  ilikeContains,
  listPageOffset,
  mapPaginatedWindowRows,
} from "../../../lib/sql-helpers";
import { tenantDbRead } from "../../../lib/tenant-write";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

function toAuditDto(r: typeof auditLogs.$inferSelect) {
  return {
    id: r.id,
    actorId: r.actorId,
    actorEmail: r.actorEmail,
    action: r.action,
    resource: r.resource,
    targetId: r.targetId,
    severity: r.severity,
    ipAddress: r.ipAddress,
    metadata: r.metadata,
    createdAt: r.createdAt.toISOString(),
  };
}

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: StrutDb) {}

  private buildAuditWhere(workspaceId: string, query: AuditQuery) {
    const conds: SQL[] = [
      eq(auditLogs.workspaceId, workspaceId),
      ...createdAtRangeConditions(
        auditLogs.createdAt,
        query.dateFrom,
        query.dateTo,
      ),
    ];
    if (query.resource) conds.push(eq(auditLogs.resource, query.resource));
    if (query.severity) conds.push(eq(auditLogs.severity, query.severity));
    if (query.actorId) conds.push(eq(auditLogs.actorId, query.actorId));
    if (query.targetId) conds.push(eq(auditLogs.targetId, query.targetId));
    const actionCond = query.action
      ? ilikeContains([auditLogs.action], query.action)
      : undefined;
    if (actionCond) conds.push(actionCond);
    const sCond = query.search
      ? ilikeContains(
          [auditLogs.action, auditLogs.resource, auditLogs.actorEmail],
          query.search,
        )
      : undefined;
    if (sCond) conds.push(sCond);
    return and(...conds);
  }

  async list(workspaceId: string, query: AuditQuery) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const where = this.buildAuditWhere(workspaceId, query);
      const offset = listPageOffset(query.page, query.pageSize);
      const cols = getTableColumns(auditLogs);
      const pageRows = await tx
        .select({
          ...cols,
          total: sql<number>`count(*) over()::int`,
        })
        .from(auditLogs)
        .where(where)
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .limit(query.pageSize)
        .offset(offset);
      return mapPaginatedWindowRows(
        pageRows,
        async () => {
          const [row] = await tx
            .select({ total: sql<number>`count(*)::int` })
            .from(auditLogs)
            .where(where);
          return row?.total;
        },
        (r) => toAuditDto(r),
      );
    });
  }

  async findById(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const [r] = await tx
        .select()
        .from(auditLogs)
        .where(
          and(eq(auditLogs.workspaceId, workspaceId), eq(auditLogs.id, id)),
        )
        .limit(1);
      if (!r) return null;
      return toAuditDto(r);
    });
  }

  append(workspaceId: string, entry: AuditAppendInput) {
    return dbTry(() =>
      withTenantScope(this.db, workspaceId, async (tx) => {
        await tx.insert(auditLogs).values({
          id: `aud_${crypto.randomUUID().slice(0, 8)}`,
          workspaceId,
          actorId: entry.actorId,
          actorEmail: entry.actorEmail,
          action: entry.action,
          resource: entry.resource,
          targetId: entry.targetId,
          severity: entry.severity ?? "info",
          ipAddress: entry.ipAddress,
          metadata: entry.metadata,
        });
      }),
    );
  }
}

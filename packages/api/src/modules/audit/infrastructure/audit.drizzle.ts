import type { AuditQuery } from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import { auditLogs } from "@strut/db/schema";
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import { escapeLike } from "../../../lib/sql-helpers";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string, query: AuditQuery) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const conds: SQL[] = [eq(auditLogs.workspaceId, workspaceId)];
        if (query.resource) conds.push(eq(auditLogs.resource, query.resource));
        if (query.severity) conds.push(eq(auditLogs.severity, query.severity));
        if (query.search) {
          const pat = `%${escapeLike(query.search)}%`;
          const sCond = or(
            ilike(auditLogs.action, pat),
            ilike(auditLogs.resource, pat),
            ilike(auditLogs.actorEmail, pat),
          );
          if (sCond) conds.push(sCond);
        }
        const where = and(...conds);
        const offset = (query.page - 1) * query.pageSize;
        const rows = await tx
          .select()
          .from(auditLogs)
          .where(where)
          .orderBy(desc(auditLogs.createdAt))
          .limit(query.pageSize)
          .offset(offset);
        const totalRows = await tx
          .select({ value: count() })
          .from(auditLogs)
          .where(where);
        return {
          items: rows.map((r) => ({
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
          })),
          total: totalRows[0]?.value ?? 0,
        };
      }),
    );
  }

  async append(workspaceId: string, entry: AuditAppendInput) {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx.insert(auditLogs).values({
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
        }),
      );
    });
  }
}

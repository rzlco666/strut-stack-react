import type { AuditLogEntry, AuditQuery, Result } from "@strut/core";
import type { StrutDb } from "@strut/db";
import { auditLogs } from "@strut/db/schema";
import { and, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import { escapeLike } from "../../../lib/sql-helpers";
import type { AuditAppendInput, AuditRepository } from "../domain/audit.port";

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: StrutDb) {}

  async list(
    query: AuditQuery,
  ): Promise<Result<{ items: AuditLogEntry[]; total: number }, DbError>> {
    const conds = [];
    if (query.resource) conds.push(eq(auditLogs.resource, query.resource));
    if (query.action) conds.push(eq(auditLogs.action, query.action));
    if (query.severity) conds.push(eq(auditLogs.severity, query.severity));
    if (query.actorId) conds.push(eq(auditLogs.actorId, query.actorId));
    if (query.dateFrom) {
      conds.push(
        gte(auditLogs.createdAt, new Date(`${query.dateFrom}T00:00:00.000Z`)),
      );
    }
    if (query.dateTo) {
      conds.push(
        lte(auditLogs.createdAt, new Date(`${query.dateTo}T23:59:59.999Z`)),
      );
    }
    if (query.search) {
      const pattern = `%${escapeLike(query.search)}%`;
      conds.push(
        or(
          ilike(auditLogs.actorEmail, pattern),
          ilike(auditLogs.action, pattern),
          ilike(auditLogs.resource, pattern),
        ),
      );
    }
    const where = conds.length > 0 ? and(...conds) : undefined;
    return dbTry(async () => {
      const [rows, [cnt]] = await Promise.all([
        this.db
          .select()
          .from(auditLogs)
          .where(where)
          .orderBy(desc(auditLogs.createdAt))
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(auditLogs)
          .where(where),
      ]);
      return {
        items: rows.map((r) => ({
          ...r,
          severity: (r.severity as AuditLogEntry["severity"]) ?? "info",
          createdAt: r.createdAt.toISOString(),
        })),
        total: cnt?.count ?? 0,
      };
    });
  }

  async append(entry: AuditAppendInput): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db.insert(auditLogs).values({
        id: `aud_${crypto.randomUUID().slice(0, 8)}`,
        ...entry,
        severity: entry.severity ?? "info",
      });
    });
  }
}

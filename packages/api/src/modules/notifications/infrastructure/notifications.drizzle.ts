import {
  type NotificationItem,
  type NotificationListQuery,
  ok,
  type Result,
} from "@strut/core";
import { notifications, type StrutDb, type StrutTx } from "@strut/db";
import {
  and,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import type { DbError } from "../../../lib/domain-error";
import {
  listPageOffset,
  mapPaginatedWindowRows,
} from "../../../lib/sql-helpers";
import { systemDbRead, tenantDbRead } from "../../../lib/tenant-write";
import type { NotificationDispatchInput } from "../../../shared/ports";
import type {
  NotificationListResult,
  NotificationsRepository,
} from "../domain/notifications.port";

function ownedWhere(workspaceId: string, userId: string, id: string) {
  return and(
    eq(notifications.id, id),
    eq(notifications.userId, userId),
    eq(notifications.workspaceId, workspaceId),
  );
}

function mapRow(r: typeof notifications.$inferSelect): NotificationItem {
  return {
    id: r.id,
    workspaceId: r.workspaceId,
    userId: r.userId,
    titleKey: r.titleKey,
    bodyParams: r.bodyParams ?? null,
    type: r.type,
    category: r.category ?? "system",
    actorId: r.actorId ?? null,
    actorName: r.actorName ?? null,
    entityType: r.entityType ?? null,
    entityId: r.entityId ?? null,
    actionUrl: r.actionUrl ?? null,
    actionMeta: r.actionMeta ?? null,
    readAt: r.readAt ? r.readAt.toISOString() : null,
    archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null,
    snoozedUntil: r.snoozedUntil ? r.snoozedUntil.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

export class DrizzleNotificationsRepository implements NotificationsRepository {
  constructor(private readonly db: StrutDb) {}

  async listByUser(
    workspaceId: string,
    userId: string,
    query: NotificationListQuery,
    allowedWorkspaceIds: string[],
  ): Promise<Result<NotificationListResult, DbError>> {
    if (query.scope === "all" && allowedWorkspaceIds.length === 0) {
      return ok({ items: [], total: 0, unreadCount: 0 });
    }

    const now = new Date();
    const runQuery = async (tx: StrutTx) => {
      const scopeCond =
        query.scope === "all"
          ? inArray(notifications.workspaceId, allowedWorkspaceIds)
          : eq(notifications.workspaceId, workspaceId);

      const baseConds = [scopeCond, eq(notifications.userId, userId)];
      const activeSnoozeCond = or(
        isNull(notifications.snoozedUntil),
        lte(notifications.snoozedUntil, now),
      );

      const unreadWhere = and(
        ...baseConds,
        isNull(notifications.readAt),
        isNull(notifications.archivedAt),
        activeSnoozeCond,
      );

      const listConds = [
        ...baseConds,
        ...(query.includeArchived
          ? []
          : [isNull(notifications.archivedAt), activeSnoozeCond]),
        ...(query.category ? [eq(notifications.category, query.category)] : []),
        ...(query.unreadOnly ? [isNull(notifications.readAt)] : []),
      ];

      const cols = getTableColumns(notifications);
      const listWhere = and(...listConds);
      type NotificationListRow = typeof notifications.$inferSelect & {
        total: number;
        unreadCount: number;
      };

      const pageRows = await tx
        .select({
          ...cols,
          total: sql<number>`count(*) over()::int`,
          unreadCount: sql<number>`(select count(*)::int from ${notifications} where ${unreadWhere})`,
        })
        .from(notifications)
        .where(listWhere)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(query.pageSize)
        .offset(listPageOffset(query.page, query.pageSize));

      if (pageRows.length === 0) {
        const metrics = await tx.execute(sql`
          select
            (select count(*)::int from ${notifications} where ${listWhere}) as total,
            (select count(*)::int from ${notifications} where ${unreadWhere}) as unread_count
        `);
        const row = metrics.rows[0];
        return {
          items: [],
          total: Number(row?.total ?? 0),
          unreadCount: Number(row?.unread_count ?? 0),
        };
      }

      const listed = await mapPaginatedWindowRows(
        pageRows,
        async () => undefined,
        (r) => {
          const { unreadCount: _skip, ...row } = r as NotificationListRow;
          return mapRow(row);
        },
      );
      return {
        ...listed,
        unreadCount: pageRows[0]?.unreadCount ?? 0,
      };
    };

    if (query.scope === "all") {
      return systemDbRead(this.db, runQuery);
    }
    return tenantDbRead(this.db, workspaceId, runQuery);
  }

  create(workspaceId: string, input: NotificationDispatchInput) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx.insert(notifications).values({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        workspaceId,
        userId: input.userId,
        titleKey: input.titleKey,
        bodyParams: input.bodyParams,
        type: input.type,
        category: input.category ?? "system",
        actorId: input.actorId ?? null,
        actorName: input.actorName ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        actionUrl: input.actionUrl ?? null,
        actionMeta: input.actionMeta ?? null,
      });
    });
  }

  markRead(workspaceId: string, userId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .update(notifications)
        .set({ readAt: new Date() })
        .where(ownedWhere(workspaceId, userId, id));
    });
  }

  markUnread(workspaceId: string, userId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .update(notifications)
        .set({ readAt: null })
        .where(ownedWhere(workspaceId, userId, id));
    });
  }

  archive(workspaceId: string, userId: string, id: string) {
    const now = new Date();
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .update(notifications)
        .set({ archivedAt: now, readAt: now })
        .where(ownedWhere(workspaceId, userId, id));
    });
  }

  snooze(
    workspaceId: string,
    userId: string,
    id: string,
    snoozedUntil: string,
  ) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .update(notifications)
        .set({ snoozedUntil: new Date(snoozedUntil) })
        .where(ownedWhere(workspaceId, userId, id));
    });
  }

  markAllRead(workspaceId: string, userId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(notifications.workspaceId, workspaceId),
            eq(notifications.userId, userId),
            isNull(notifications.readAt),
          ),
        );
    });
  }

  clearRead(workspaceId: string, userId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx
        .delete(notifications)
        .where(
          and(
            eq(notifications.workspaceId, workspaceId),
            eq(notifications.userId, userId),
            isNotNull(notifications.readAt),
          ),
        );
    });
  }

  remove(workspaceId: string, userId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx.delete(notifications).where(ownedWhere(workspaceId, userId, id));
    });
  }
}

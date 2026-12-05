import {
  type NotificationItem,
  type NotificationListQuery,
  ok,
  type Result,
} from "@strut/core";
import {
  notifications,
  type StrutDb,
  withSystemDb,
  withTenantDb,
} from "@strut/db";
import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { NotificationDispatchInput } from "../../../shared/ports";
import type {
  NotificationListResult,
  NotificationsRepository,
} from "../domain/notifications.port";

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
    type Tx = Parameters<Parameters<typeof withTenantDb>[2]>[0];
    const runQuery = async (tx: Tx) => {
      const scopeCond =
        query.scope === "all"
          ? inArray(notifications.workspaceId, allowedWorkspaceIds)
          : eq(notifications.workspaceId, workspaceId);

      const baseConds = [scopeCond, eq(notifications.userId, userId)];
      const activeSnoozeCond = or(
        isNull(notifications.snoozedUntil),
        lte(notifications.snoozedUntil, now),
      );

      const [unreadRow] = await tx
        .select({
          unreadCount: sql<number>`count(*)::int`,
        })
        .from(notifications)
        .where(
          and(
            ...baseConds,
            isNull(notifications.readAt),
            isNull(notifications.archivedAt),
            activeSnoozeCond,
          ),
        );

      const listConds = [...baseConds];
      if (!query.includeArchived) {
        listConds.push(isNull(notifications.archivedAt));
        if (activeSnoozeCond) listConds.push(activeSnoozeCond);
      }
      if (query.category) {
        listConds.push(eq(notifications.category, query.category));
      }
      if (query.unreadOnly) {
        listConds.push(isNull(notifications.readAt));
      }

      const [totalRow] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(...listConds));

      const rows = await tx
        .select()
        .from(notifications)
        .where(and(...listConds))
        .orderBy(desc(notifications.createdAt))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize);

      return {
        items: rows.map(mapRow),
        total: totalRow?.total ?? 0,
        unreadCount: unreadRow?.unreadCount ?? 0,
      };
    };

    return dbTry(() =>
      query.scope === "all"
        ? withSystemDb(this.db, runQuery)
        : withTenantDb(this.db, workspaceId, runQuery),
    );
  }

  create(
    workspaceId: string,
    input: NotificationDispatchInput,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx.insert(notifications).values({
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
        }),
      );
    });
  }

  markRead(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .update(notifications)
          .set({ readAt: new Date() })
          .where(
            and(eq(notifications.id, id), eq(notifications.userId, userId)),
          ),
      );
    });
  }

  markUnread(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .update(notifications)
          .set({ readAt: null })
          .where(
            and(eq(notifications.id, id), eq(notifications.userId, userId)),
          ),
      );
    });
  }

  archive(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      const now = new Date();
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .update(notifications)
          .set({ archivedAt: now, readAt: now })
          .where(
            and(eq(notifications.id, id), eq(notifications.userId, userId)),
          ),
      );
    });
  }

  snooze(
    workspaceId: string,
    userId: string,
    id: string,
    snoozedUntil: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .update(notifications)
          .set({ snoozedUntil: new Date(snoozedUntil) })
          .where(
            and(eq(notifications.id, id), eq(notifications.userId, userId)),
          ),
      );
    });
  }

  markAllRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .update(notifications)
          .set({ readAt: new Date() })
          .where(
            and(
              eq(notifications.workspaceId, workspaceId),
              eq(notifications.userId, userId),
              isNull(notifications.readAt),
            ),
          ),
      );
    });
  }

  clearRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .delete(notifications)
          .where(
            and(
              eq(notifications.workspaceId, workspaceId),
              eq(notifications.userId, userId),
              isNotNull(notifications.readAt),
            ),
          ),
      );
    });
  }

  remove(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .delete(notifications)
          .where(
            and(eq(notifications.id, id), eq(notifications.userId, userId)),
          ),
      );
    });
  }
}

import type { NotificationItem } from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import { notifications } from "@strut/db/schema";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { NotificationsRepository } from "../domain/notifications.port";

export class DrizzleNotificationsRepository implements NotificationsRepository {
  constructor(private readonly db: StrutDb) {}

  async listByUser(workspaceId: string, userId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select()
          .from(notifications)
          .where(
            and(
              eq(notifications.workspaceId, workspaceId),
              eq(notifications.userId, userId),
            ),
          )
          .orderBy(desc(notifications.createdAt))
          .limit(50);
        return rows.map((r) => ({
          id: r.id,
          userId: r.userId,
          titleKey: r.titleKey,
          bodyParams: r.bodyParams,
          type: r.type as NotificationItem["type"],
          readAt: r.readAt ? r.readAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
        }));
      }),
    );
  }

  async create(
    workspaceId: string,
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ) {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx.insert(notifications).values({
          id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
          workspaceId,
          userId: input.userId,
          titleKey: input.titleKey,
          bodyParams: input.bodyParams,
          type: input.type,
        }),
      );
    });
  }

  async markRead(workspaceId: string, userId: string, id: string) {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, (tx) =>
        tx
          .update(notifications)
          .set({ readAt: new Date() })
          .where(
            and(
              eq(notifications.workspaceId, workspaceId),
              eq(notifications.id, id),
              eq(notifications.userId, userId),
              isNull(notifications.readAt),
            ),
          ),
      );
    });
  }

  async markAllRead(workspaceId: string, userId: string) {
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

  async clearRead(workspaceId: string, userId: string) {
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
}

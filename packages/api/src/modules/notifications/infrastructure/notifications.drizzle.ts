import type { NotificationItem, Result } from "@strut/core";
import type { StrutDb } from "@strut/db";
import { notifications } from "@strut/db/schema";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { NotificationsRepository } from "../domain/notifications.port";

export class DrizzleNotificationsRepository implements NotificationsRepository {
  constructor(private readonly db: StrutDb) {}

  async listByUser(
    userId: string,
  ): Promise<Result<NotificationItem[], DbError>> {
    return dbTry(async () => {
      const rows = await this.db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userId))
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
    });
  }

  async create(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db.insert(notifications).values({
        id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
        ...input,
      });
    });
  }

  async markRead(userId: string, id: string): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
    });
  }

  async markAllRead(userId: string): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(eq(notifications.userId, userId), isNull(notifications.readAt)),
        );
    });
  }

  async clearRead(userId: string): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db
        .delete(notifications)
        .where(
          and(
            eq(notifications.userId, userId),
            isNotNull(notifications.readAt),
          ),
        );
    });
  }
}

import { type NotificationItem, ok, type Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { NotificationsRepository } from "../domain/notifications.port";

export class MemoryNotificationsRepository implements NotificationsRepository {
  constructor(private readonly store: MemoryStore) {}

  async listByUser(
    userId: string,
  ): Promise<Result<NotificationItem[], DbError>> {
    return ok(
      this.store.notifications.filter((n) => n.userId === userId).slice(0, 50),
    );
  }

  async create(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<Result<void, DbError>> {
    this.store.notifications.unshift({
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      ...input,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
    return ok(undefined);
  }

  async markRead(userId: string, id: string): Promise<Result<void, DbError>> {
    const n = this.store.notifications.find(
      (x) => x.id === id && x.userId === userId,
    );
    if (n) n.readAt = new Date().toISOString();
    return ok(undefined);
  }

  async markAllRead(userId: string): Promise<Result<void, DbError>> {
    const now = new Date().toISOString();
    for (const n of this.store.notifications) {
      if (n.userId === userId && !n.readAt) n.readAt = now;
    }
    return ok(undefined);
  }

  async clearRead(userId: string): Promise<Result<void, DbError>> {
    this.store.notifications = this.store.notifications.filter(
      (n) => n.userId !== userId || !n.readAt,
    );
    return ok(undefined);
  }
}

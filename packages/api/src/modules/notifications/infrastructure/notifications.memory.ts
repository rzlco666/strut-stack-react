import type { NotificationItem } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { NotificationsRepository } from "../domain/notifications.port";

export class MemoryNotificationsRepository implements NotificationsRepository {
  constructor(private readonly store: MemoryStore) {}

  async listByUser(userId: string): Promise<NotificationItem[]> {
    return this.store.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async create(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<void> {
    this.store.notifications.push({
      ...input,
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  async markRead(userId: string, id: string): Promise<void> {
    const item = this.store.notifications.find(
      (n) => n.id === id && n.userId === userId,
    );
    if (item && !item.readAt) item.readAt = new Date().toISOString();
  }

  async markAllRead(userId: string): Promise<void> {
    const now = new Date().toISOString();
    for (const n of this.store.notifications) {
      if (n.userId === userId && !n.readAt) n.readAt = now;
    }
  }

  async clearRead(userId: string): Promise<void> {
    this.store.notifications = this.store.notifications.filter(
      (n) => !(n.userId === userId && n.readAt),
    );
  }
}

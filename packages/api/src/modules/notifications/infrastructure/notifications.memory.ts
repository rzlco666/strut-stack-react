import { type NotificationItem, ok } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { NotificationsRepository } from "../domain/notifications.port";

export class MemoryNotificationsRepository implements NotificationsRepository {
  constructor(private readonly store: MemoryStore) {}

  async listByUser(workspaceId: string, userId: string) {
    const items = this.store.notifications
      .filter((n) => n.workspaceId === workspaceId && n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
    return ok(items);
  }

  async create(
    workspaceId: string,
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ) {
    this.store.notifications.push({
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      ...input,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
    return ok(undefined);
  }

  async markRead(workspaceId: string, userId: string, id: string) {
    const item = this.store.notifications.find(
      (n) =>
        n.workspaceId === workspaceId && n.id === id && n.userId === userId,
    );
    if (item && !item.readAt) item.readAt = new Date().toISOString();
    return ok(undefined);
  }

  async markAllRead(workspaceId: string, userId: string) {
    const now = new Date().toISOString();
    for (const n of this.store.notifications) {
      if (n.workspaceId === workspaceId && n.userId === userId && !n.readAt) {
        n.readAt = now;
      }
    }
    return ok(undefined);
  }

  async clearRead(workspaceId: string, userId: string) {
    this.store.notifications = this.store.notifications.filter(
      (n) =>
        !(n.workspaceId === workspaceId && n.userId === userId && n.readAt),
    );
    return ok(undefined);
  }
}

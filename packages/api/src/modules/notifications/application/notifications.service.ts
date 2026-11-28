import type { NotificationItem } from "@strut/core";
import type { NotificationDispatcher } from "../../../shared/ports";
import type { NotificationsRepository } from "../domain/notifications.port";

export class NotificationsService implements NotificationDispatcher {
  constructor(private readonly repo: NotificationsRepository) {}

  listByUser(userId: string): Promise<NotificationItem[]> {
    return this.repo.listByUser(userId);
  }

  dispatch(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<void> {
    return this.repo.create(input);
  }

  markRead(userId: string, id: string): Promise<void> {
    return this.repo.markRead(userId, id);
  }

  markAllRead(userId: string): Promise<void> {
    return this.repo.markAllRead(userId);
  }

  clearRead(userId: string): Promise<void> {
    return this.repo.clearRead?.(userId) ?? Promise.resolve();
  }
}

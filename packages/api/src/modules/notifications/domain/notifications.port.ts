import type { NotificationItem } from "@strut/core";

export interface NotificationsRepository {
  listByUser(userId: string): Promise<NotificationItem[]>;
  create(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<void>;
  markRead(userId: string, id: string): Promise<void>;
  markAllRead(userId: string): Promise<void>;
  clearRead?(userId: string): Promise<void>;
}

import type { NotificationItem, Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface NotificationsRepository {
  listByUser(userId: string): Promise<Result<NotificationItem[], DbError>>;
  create(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<Result<void, DbError>>;
  markRead(userId: string, id: string): Promise<Result<void, DbError>>;
  markAllRead(userId: string): Promise<Result<void, DbError>>;
  clearRead(userId: string): Promise<Result<void, DbError>>;
}

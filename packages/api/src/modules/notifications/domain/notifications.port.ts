import type { NotificationItem, Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface NotificationsRepository {
  listByUser(
    workspaceId: string,
    userId: string,
  ): Promise<Result<NotificationItem[], DbError>>;
  create(
    workspaceId: string,
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt">,
  ): Promise<Result<void, DbError>>;
  markRead(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>>;
  markAllRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>>;
  clearRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>>;
}

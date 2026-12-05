import type {
  NotificationItem,
  NotificationListQuery,
  Result,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { NotificationDispatchInput } from "../../../shared/ports";

export interface NotificationListResult {
  items: NotificationItem[];
  total: number;
  unreadCount: number;
}

export interface NotificationsRepository {
  listByUser(
    workspaceId: string,
    userId: string,
    query: NotificationListQuery,
    allowedWorkspaceIds: string[],
  ): Promise<Result<NotificationListResult, DbError>>;
  create(
    workspaceId: string,
    input: NotificationDispatchInput,
  ): Promise<Result<void, DbError>>;
  markRead(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>>;
  markUnread(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>>;
  archive(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>>;
  snooze(
    workspaceId: string,
    userId: string,
    id: string,
    snoozedUntil: string,
  ): Promise<Result<void, DbError>>;
  markAllRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>>;
  clearRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>>;
  remove(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>>;
}

import type { NotificationItem } from "@strut/core";
import { getTenantContext } from "../../../lib/tenant-context";
import type { NotificationDispatcher } from "../../../shared/ports";
import type { NotificationsRepository } from "../domain/notifications.port";

export class NotificationsService implements NotificationDispatcher {
  constructor(private readonly repo: NotificationsRepository) {}

  listByUser(workspaceId: string, userId: string) {
    return this.repo.listByUser(workspaceId, userId);
  }

  dispatch(
    input: Omit<NotificationItem, "id" | "readAt" | "createdAt"> & {
      workspaceId?: string;
    },
  ) {
    const workspaceId =
      input.workspaceId ?? getTenantContext()?.workspaceId ?? "ws_acme";
    return this.repo.create(workspaceId, input);
  }

  markRead(workspaceId: string, userId: string, id: string) {
    return this.repo.markRead(workspaceId, userId, id);
  }

  markAllRead(workspaceId: string, userId: string) {
    return this.repo.markAllRead(workspaceId, userId);
  }

  clearRead(workspaceId: string, userId: string) {
    return this.repo.clearRead(workspaceId, userId);
  }
}

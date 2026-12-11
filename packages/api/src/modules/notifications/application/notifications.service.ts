import {
  err,
  type NotificationListQuery,
  type NotificationPrefs,
  type NotificationSnoozeInput,
  ok,
  type Result,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import { resolveScopedWorkspaceId } from "../../../lib/tenant-context";
import type {
  NotificationDispatcher,
  NotificationDispatchInput,
} from "../../../shared/ports";
import type { NotificationsRepository } from "../domain/notifications.port";

export interface NotificationPrefsReader {
  getNotificationPrefs(
    userId: string,
  ): Promise<Result<NotificationPrefs, DomainError>>;
}

function resolvePrefKey(
  input: NotificationDispatchInput,
): keyof NotificationPrefs | null {
  if (input.prefKey) return input.prefKey;
  if (input.type === "security" || input.category === "security") {
    return "securityAlerts";
  }
  if (input.category === "records") return "recordUpdates";
  if (input.category === "approvals") return "roleChanges";
  return null;
}

export class NotificationsService implements NotificationDispatcher {
  constructor(
    private readonly repo: NotificationsRepository,
    private readonly prefsReader?: NotificationPrefsReader,
  ) {}

  listByUser(
    workspaceId: string,
    userId: string,
    query: NotificationListQuery,
    allowedWorkspaceIds: string[],
  ) {
    return this.repo.listByUser(
      workspaceId,
      userId,
      query,
      allowedWorkspaceIds,
    );
  }

  async dispatch(input: NotificationDispatchInput) {
    const workspaceId = resolveScopedWorkspaceId(input.workspaceId);
    if (!workspaceId) {
      return err({
        type: "VALIDATION_ERROR",
        message: "Workspace context is required for notifications",
      } as const);
    }

    if (this.prefsReader) {
      const prefKey = resolvePrefKey(input);
      if (prefKey) {
        const prefsRes = await this.prefsReader.getNotificationPrefs(
          input.userId,
        );
        if (prefsRes.ok && prefsRes.data[prefKey] === false) {
          return ok(undefined);
        }
      }
    }

    return this.repo.create(workspaceId, input);
  }

  markRead(workspaceId: string, userId: string, id: string) {
    return this.repo.markRead(workspaceId, userId, id);
  }

  markUnread(workspaceId: string, userId: string, id: string) {
    return this.repo.markUnread(workspaceId, userId, id);
  }

  archive(workspaceId: string, userId: string, id: string) {
    return this.repo.archive(workspaceId, userId, id);
  }

  snooze(
    workspaceId: string,
    userId: string,
    id: string,
    preset: NotificationSnoozeInput["preset"],
  ) {
    const now = Date.now();
    const ms =
      preset === "1h"
        ? 3600_000
        : preset === "tomorrow"
          ? 24 * 3600_000
          : 7 * 24 * 3600_000;
    return this.repo.snooze(
      workspaceId,
      userId,
      id,
      new Date(now + ms).toISOString(),
    );
  }

  markAllRead(workspaceId: string, userId: string) {
    return this.repo.markAllRead(workspaceId, userId);
  }

  clearRead(workspaceId: string, userId: string) {
    return this.repo.clearRead(workspaceId, userId);
  }

  remove(workspaceId: string, userId: string, id: string) {
    return this.repo.remove(workspaceId, userId, id);
  }
}

import { type NotificationListQuery, ok, type Result } from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { NotificationDispatchInput } from "../../../shared/ports";
import type {
  NotificationListResult,
  NotificationsRepository,
} from "../domain/notifications.port";

export class MemoryNotificationsRepository implements NotificationsRepository {
  constructor(private readonly store: MemoryStore) {}

  async listByUser(
    workspaceId: string,
    userId: string,
    query: NotificationListQuery,
    allowedWorkspaceIds: string[],
  ): Promise<Result<NotificationListResult, DbError>> {
    const nowIso = new Date().toISOString();
    const targetWorkspaces =
      query.scope === "all"
        ? new Set(allowedWorkspaceIds)
        : new Set([workspaceId]);

    const userRows = this.store.notifications
      .filter((n) => targetWorkspaces.has(n.workspaceId) && n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unreadCount = userRows.filter(
      (n) =>
        !n.readAt &&
        !n.archivedAt &&
        (!n.snoozedUntil || n.snoozedUntil <= nowIso),
    ).length;

    const filtered = userRows.filter((n) => {
      if (!query.includeArchived && n.archivedAt) return false;
      if (!query.includeArchived && n.snoozedUntil && n.snoozedUntil > nowIso) {
        return false;
      }
      if (query.category && n.category !== query.category) return false;
      if (query.unreadOnly && n.readAt) return false;
      return true;
    });

    const start = (query.page - 1) * query.pageSize;
    return ok({
      items: filtered.slice(start, start + query.pageSize),
      total: filtered.length,
      unreadCount,
    });
  }

  async create(
    workspaceId: string,
    input: NotificationDispatchInput,
  ): Promise<Result<void, DbError>> {
    this.store.notifications.unshift({
      id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      userId: input.userId,
      titleKey: input.titleKey,
      bodyParams: input.bodyParams,
      type: input.type,
      category: input.category ?? "system",
      actorId: input.actorId ?? null,
      actorName: input.actorName ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      actionUrl: input.actionUrl ?? null,
      actionMeta: input.actionMeta ?? null,
      readAt: null,
      archivedAt: null,
      snoozedUntil: null,
      createdAt: new Date().toISOString(),
    });
    return ok(undefined);
  }

  async markRead(
    workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    const item = this.store.notifications.find(
      (n) =>
        (n.workspaceId === workspaceId || n.userId === userId) &&
        n.id === id &&
        n.userId === userId,
    );
    if (item) item.readAt = new Date().toISOString();
    return ok(undefined);
  }

  async markUnread(
    _workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    const item = this.store.notifications.find(
      (n) => n.id === id && n.userId === userId,
    );
    if (item) item.readAt = null;
    return ok(undefined);
  }

  async archive(
    _workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    const item = this.store.notifications.find(
      (n) => n.id === id && n.userId === userId,
    );
    if (item) {
      const now = new Date().toISOString();
      item.archivedAt = now;
      if (!item.readAt) item.readAt = now;
    }
    return ok(undefined);
  }

  async snooze(
    _workspaceId: string,
    userId: string,
    id: string,
    snoozedUntil: string,
  ): Promise<Result<void, DbError>> {
    const item = this.store.notifications.find(
      (n) => n.id === id && n.userId === userId,
    );
    if (item) item.snoozedUntil = snoozedUntil;
    return ok(undefined);
  }

  async markAllRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>> {
    const now = new Date().toISOString();
    for (const n of this.store.notifications) {
      if (n.workspaceId === workspaceId && n.userId === userId && !n.readAt) {
        n.readAt = now;
      }
    }
    return ok(undefined);
  }

  async clearRead(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>> {
    this.store.notifications = this.store.notifications.filter(
      (n) =>
        !(n.workspaceId === workspaceId && n.userId === userId && n.readAt),
    );
    return ok(undefined);
  }

  async remove(
    _workspaceId: string,
    userId: string,
    id: string,
  ): Promise<Result<void, DbError>> {
    this.store.notifications = this.store.notifications.filter(
      (n) => !(n.id === id && n.userId === userId),
    );
    return ok(undefined);
  }
}

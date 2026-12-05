import {
  type AuditSeverity,
  buildEntityLink,
  type DeeplinkEntityType,
  type NotificationActionMeta,
  type NotificationCategory,
  type NotificationItem,
} from "@strut/core";
import { getTenantContext } from "../lib/tenant-context";
import type {
  AuditLogger,
  NotificationDispatcher,
  NotificationDispatchInput,
  WebhookEmitter,
} from "./ports";

export interface DomainEvent {
  type: string;
  resource: string;
  workspaceId?: string;
  actor: { id: string | null; email: string | null; name?: string | null };
  entity: { type: DeeplinkEntityType; id: string | null; tab?: string };
  severity?: AuditSeverity;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  notify?: {
    recipients: string[];
    includeActor?: boolean;
    titleKey: string;
    bodyParams: Record<string, string | number> | null;
    type: NotificationItem["type"];
    category: NotificationCategory;
    prefKey?: NotificationDispatchInput["prefKey"];
    actionMeta?: NotificationActionMeta | null;
    extraParams?: Record<string, string>;
  };
  webhookPayload?: Record<string, unknown>;
}

export class DomainEventBus {
  constructor(
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly webhooks: WebhookEmitter,
  ) {}

  async publish(event: DomainEvent): Promise<void> {
    const ctx = getTenantContext();
    const workspaceId = event.workspaceId ?? ctx?.workspaceId ?? "ws_acme";
    const eventId = `evt_${crypto.randomUUID().slice(0, 12)}`;

    const auditMeta: Record<string, unknown> = {
      eventId,
      ...(event.before ? { before: event.before } : {}),
      ...(event.after ? { after: event.after } : {}),
      ...(event.metadata ?? {}),
    };

    await this.audit.log({
      workspaceId,
      actorId: event.actor.id,
      actorEmail: event.actor.email,
      action: event.type,
      resource: event.resource,
      targetId: event.entity.id,
      severity: event.severity ?? "info",
      ipAddress: ctx?.ipAddress ?? null,
      metadata: auditMeta,
    });

    if (event.notify && event.notify.recipients.length > 0) {
      const unique = Array.from(new Set(event.notify.recipients)).filter(
        (uid) => event.notify?.includeActor || uid !== event.actor.id,
      );
      const actionUrl = buildEntityLink({
        entityType: event.entity.type,
        entityId: event.entity.id,
        ...(event.entity.tab ? { tab: event.entity.tab } : {}),
        ...(event.notify.extraParams
          ? { extra: event.notify.extraParams }
          : {}),
      });
      await Promise.all(
        unique.map((userId) =>
          this.notifications.dispatch({
            workspaceId,
            userId,
            titleKey: event.notify?.titleKey ?? "notifications.welcome",
            bodyParams: event.notify?.bodyParams ?? null,
            type: event.notify?.type ?? "info",
            category: event.notify?.category ?? "system",
            actorId: event.actor.id,
            actorName: event.actor.name ?? event.actor.email,
            entityType: event.entity.type,
            entityId: event.entity.id,
            actionUrl,
            actionMeta: event.notify?.actionMeta ?? null,
            ...(event.notify?.prefKey ? { prefKey: event.notify.prefKey } : {}),
          }),
        ),
      );
    }

    if (event.webhookPayload) {
      try {
        await this.webhooks.emitEvent(workspaceId, event.type, {
          eventId,
          entityType: event.entity.type,
          entityId: event.entity.id,
          actorId: event.actor.id,
          ...event.webhookPayload,
        });
      } catch {
        // Webhook delivery errors must never fail the primary domain mutation
      }
    }
  }
}

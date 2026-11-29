import {
  type CreateWebhookInput,
  ok,
  type Result,
  type UpdateWebhookInput,
  type WebhookDeliveryItem,
  type WebhookEndpointItem,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { WebhooksRepository } from "../domain/webhooks.port";

export class MemoryWebhooksRepository implements WebhooksRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(
    workspaceId?: string,
  ): Promise<Result<WebhookEndpointItem[], DbError>> {
    return ok(
      this.store.webhooks.filter((w) =>
        !workspaceId || workspaceId === "all"
          ? true
          : w.workspaceId === workspaceId,
      ),
    );
  }

  async findById(
    id: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return ok(this.store.webhooks.find((w) => w.id === id) ?? null);
  }

  async create(
    input: CreateWebhookInput,
    secret: string,
  ): Promise<Result<WebhookEndpointItem, DbError>> {
    const now = new Date().toISOString();
    const created: WebhookEndpointItem = {
      id: `wh_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId: input.workspaceId,
      name: input.name,
      url: input.url,
      secret,
      events: input.events,
      status: "active",
      description: input.description ?? null,
      lastDeliveryAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.webhooks.unshift(created);
    return ok(created);
  }

  async update(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    const idx = this.store.webhooks.findIndex((w) => w.id === id);
    const current = idx >= 0 ? this.store.webhooks[idx] : undefined;
    if (!current) return ok(null);
    const updated = {
      ...current,
      workspaceId: input.workspaceId ?? current.workspaceId,
      name: input.name ?? current.name,
      url: input.url ?? current.url,
      events: input.events ?? current.events,
      status: input.status ?? current.status,
      description:
        input.description !== undefined
          ? input.description
          : current.description,
      updatedAt: new Date().toISOString(),
    };
    this.store.webhooks[idx] = updated;
    return ok(updated);
  }

  async remove(id: string): Promise<Result<void, DbError>> {
    this.store.webhooks = this.store.webhooks.filter((w) => w.id !== id);
    return ok(undefined);
  }

  async rotateSecret(
    id: string,
    secret: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    const idx = this.store.webhooks.findIndex((w) => w.id === id);
    const current = idx >= 0 ? this.store.webhooks[idx] : undefined;
    if (!current) return ok(null);
    const updated = { ...current, secret, updatedAt: new Date().toISOString() };
    this.store.webhooks[idx] = updated;
    return ok(updated);
  }

  async listDeliveries(
    endpointId: string,
  ): Promise<Result<WebhookDeliveryItem[], DbError>> {
    return ok(
      this.store.webhookDeliveries
        .filter((d) => d.endpointId === endpointId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 100),
    );
  }

  async findDeliveryById(
    deliveryId: string,
  ): Promise<Result<WebhookDeliveryItem | null, DbError>> {
    return ok(
      this.store.webhookDeliveries.find((d) => d.id === deliveryId) ?? null,
    );
  }

  async recordDelivery(
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<Result<void, DbError>> {
    this.store.webhookDeliveries.unshift(delivery);
    if (this.store.webhookDeliveries.length > 500) {
      this.store.webhookDeliveries.length = 500;
    }
    if (updateEndpointLastDelivery) {
      const idx = this.store.webhooks.findIndex(
        (w) => w.id === delivery.endpointId,
      );
      const current = idx >= 0 ? this.store.webhooks[idx] : undefined;
      if (current) {
        this.store.webhooks[idx] = {
          ...current,
          lastDeliveryAt: delivery.createdAt,
        };
      }
    }
    return ok(undefined);
  }
}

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
    workspaceId: string,
  ): Promise<Result<WebhookEndpointItem[], DbError>> {
    return ok(
      this.store.webhooks
        .filter((w) => w.workspaceId === workspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return ok(
      this.store.webhooks.find(
        (w) => w.workspaceId === workspaceId && w.id === id,
      ) ?? null,
    );
  }

  async countEndpoints(workspaceId: string) {
    return ok(
      this.store.webhooks.filter((w) => w.workspaceId === workspaceId).length,
    );
  }

  async getWebhookLimit(workspaceId: string) {
    const ws = this.store.workspaces.find((w) => w.id === workspaceId);
    return ok(ws?.webhookLimit ?? 20);
  }

  async create(
    workspaceId: string,
    input: CreateWebhookInput,
    secret: string,
  ): Promise<Result<WebhookEndpointItem, DbError>> {
    const now = new Date().toISOString();
    const item: WebhookEndpointItem = {
      id: `wh_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      name: input.name,
      url: input.url,
      secret,
      events: [...input.events],
      status: "active",
      description: input.description ?? null,
      lastDeliveryAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.webhooks.unshift(item);
    return ok(item);
  }

  async update(
    workspaceId: string,
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    const idx = this.store.webhooks.findIndex(
      (w) => w.workspaceId === workspaceId && w.id === id,
    );
    if (idx === -1) return ok(null);
    const cur = this.store.webhooks[idx];
    if (!cur) return ok(null);
    const next: WebhookEndpointItem = {
      ...cur,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.url !== undefined ? { url: input.url } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      events: input.events ? [...input.events] : cur.events,
      updatedAt: new Date().toISOString(),
    };
    this.store.webhooks[idx] = next;
    return ok(next);
  }

  async remove(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>> {
    const before = this.store.webhooks.length;
    this.store.webhooks = this.store.webhooks.filter(
      (w) => !(w.workspaceId === workspaceId && w.id === id),
    );
    this.store.webhookDeliveries = this.store.webhookDeliveries.filter(
      (d) => !(d.workspaceId === workspaceId && d.endpointId === id),
    );
    return ok(this.store.webhooks.length < before);
  }

  async rotateSecret(
    workspaceId: string,
    id: string,
    secret: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    const idx = this.store.webhooks.findIndex(
      (w) => w.workspaceId === workspaceId && w.id === id,
    );
    if (idx === -1) return ok(null);
    const cur = this.store.webhooks[idx];
    if (!cur) return ok(null);
    const next = { ...cur, secret, updatedAt: new Date().toISOString() };
    this.store.webhooks[idx] = next;
    return ok(next);
  }

  async listDeliveries(
    workspaceId: string,
    endpointId: string,
  ): Promise<Result<WebhookDeliveryItem[], DbError>> {
    return ok(
      this.store.webhookDeliveries
        .filter(
          (d) => d.workspaceId === workspaceId && d.endpointId === endpointId,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async findDeliveryById(
    workspaceId: string,
    deliveryId: string,
  ): Promise<Result<WebhookDeliveryItem | null, DbError>> {
    return ok(
      this.store.webhookDeliveries.find(
        (d) => d.workspaceId === workspaceId && d.id === deliveryId,
      ) ?? null,
    );
  }

  async recordDelivery(
    workspaceId: string,
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<Result<void, DbError>> {
    this.store.webhookDeliveries.unshift({ ...delivery, workspaceId });
    if (updateEndpointLastDelivery) {
      const ep = this.store.webhooks.find(
        (w) => w.workspaceId === workspaceId && w.id === delivery.endpointId,
      );
      if (ep) ep.lastDeliveryAt = delivery.createdAt;
    }
    return ok(undefined);
  }
}

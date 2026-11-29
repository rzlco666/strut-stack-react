import type {
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookDeliveryItem,
  WebhookEndpointItem,
} from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { WebhooksRepository } from "../domain/webhooks.port";

export class MemoryWebhooksRepository implements WebhooksRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId?: string) {
    return this.store.webhooks.filter((w) =>
      !workspaceId || workspaceId === "all"
        ? true
        : w.workspaceId === workspaceId,
    );
  }

  async findById(id: string) {
    return this.store.webhooks.find((w) => w.id === id) ?? null;
  }

  async create(input: CreateWebhookInput, secret: string) {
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
    return created;
  }

  async update(id: string, input: UpdateWebhookInput) {
    const idx = this.store.webhooks.findIndex((w) => w.id === id);
    const current = idx >= 0 ? this.store.webhooks[idx] : undefined;
    if (!current) return null;
    const updated = {
      ...current,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.store.webhooks[idx] = updated;
    return updated;
  }

  async remove(id: string) {
    this.store.webhooks = this.store.webhooks.filter((w) => w.id !== id);
  }

  async rotateSecret(id: string, secret: string) {
    const idx = this.store.webhooks.findIndex((w) => w.id === id);
    const current = idx >= 0 ? this.store.webhooks[idx] : undefined;
    if (!current) return null;
    const updated = { ...current, secret, updatedAt: new Date().toISOString() };
    this.store.webhooks[idx] = updated;
    return updated;
  }

  async listDeliveries(endpointId: string) {
    return this.store.webhookDeliveries
      .filter((d) => d.endpointId === endpointId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100);
  }

  async findDeliveryById(deliveryId: string) {
    return (
      this.store.webhookDeliveries.find((d) => d.id === deliveryId) ?? null
    );
  }

  async recordDelivery(
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ) {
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
  }
}

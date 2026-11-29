import type {
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookDeliveryItem,
  WebhookEndpointItem,
} from "@strut/core";

export interface WebhooksRepository {
  list(workspaceId?: string): Promise<WebhookEndpointItem[]>;
  findById(id: string): Promise<WebhookEndpointItem | null>;
  create(
    input: CreateWebhookInput,
    secret: string,
  ): Promise<WebhookEndpointItem>;
  update(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<WebhookEndpointItem | null>;
  remove(id: string): Promise<void>;
  rotateSecret(id: string, secret: string): Promise<WebhookEndpointItem | null>;
  listDeliveries(endpointId: string): Promise<WebhookDeliveryItem[]>;
  findDeliveryById(deliveryId: string): Promise<WebhookDeliveryItem | null>;
  recordDelivery(
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<void>;
}

import type {
  CreateWebhookInput,
  Result,
  UpdateWebhookInput,
  WebhookDeliveryItem,
  WebhookEndpointItem,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface WebhooksRepository {
  list(workspaceId?: string): Promise<Result<WebhookEndpointItem[], DbError>>;
  findById(id: string): Promise<Result<WebhookEndpointItem | null, DbError>>;
  create(
    input: CreateWebhookInput,
    secret: string,
  ): Promise<Result<WebhookEndpointItem, DbError>>;
  update(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem | null, DbError>>;
  remove(id: string): Promise<Result<void, DbError>>;
  rotateSecret(
    id: string,
    secret: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>>;
  listDeliveries(
    endpointId: string,
  ): Promise<Result<WebhookDeliveryItem[], DbError>>;
  findDeliveryById(
    deliveryId: string,
  ): Promise<Result<WebhookDeliveryItem | null, DbError>>;
  recordDelivery(
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<Result<void, DbError>>;
}

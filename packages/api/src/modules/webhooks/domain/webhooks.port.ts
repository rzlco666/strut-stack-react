import type {
  CreateWebhookInput,
  Result,
  UpdateWebhookInput,
  WebhookDeliveryItem,
  WebhookEndpointItem,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface WebhooksRepository {
  list(workspaceId: string): Promise<Result<WebhookEndpointItem[], DbError>>;
  findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>>;
  countEndpoints(workspaceId: string): Promise<Result<number, DbError>>;
  getWebhookLimit(workspaceId: string): Promise<Result<number, DbError>>;
  create(
    workspaceId: string,
    input: CreateWebhookInput,
    secret: string,
  ): Promise<Result<WebhookEndpointItem, DbError>>;
  update(
    workspaceId: string,
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem | null, DbError>>;
  remove(workspaceId: string, id: string): Promise<Result<boolean, DbError>>;
  rotateSecret(
    workspaceId: string,
    id: string,
    secret: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>>;
  listDeliveries(
    workspaceId: string,
    endpointId: string,
  ): Promise<Result<WebhookDeliveryItem[], DbError>>;
  findDeliveryById(
    workspaceId: string,
    deliveryId: string,
  ): Promise<Result<WebhookDeliveryItem | null, DbError>>;
  recordDelivery(
    workspaceId: string,
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<Result<void, DbError>>;
}

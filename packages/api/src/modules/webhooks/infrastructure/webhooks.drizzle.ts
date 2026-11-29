import type {
  CreateWebhookInput,
  Result,
  UpdateWebhookInput,
  WebhookDeliveryItem,
  WebhookEndpointItem,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { webhookDeliveries, webhookEndpoints } from "@strut/db/schema";
import { desc, eq } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { WebhooksRepository } from "../domain/webhooks.port";

function mapEndpoint(
  w: typeof webhookEndpoints.$inferSelect,
): WebhookEndpointItem {
  return {
    ...w,
    status: w.status as WebhookEndpointItem["status"],
    lastDeliveryAt: w.lastDeliveryAt?.toISOString() ?? null,
    createdAt: w.createdAt.toISOString(),
    updatedAt: w.updatedAt.toISOString(),
  };
}

export class DrizzleWebhooksRepository implements WebhooksRepository {
  constructor(private readonly db: StrutDb) {}

  async list(
    workspaceId?: string,
  ): Promise<Result<WebhookEndpointItem[], DbError>> {
    const where =
      workspaceId && workspaceId !== "all"
        ? eq(webhookEndpoints.workspaceId, workspaceId)
        : undefined;
    return dbTry(async () => {
      const rows = await this.db
        .select()
        .from(webhookEndpoints)
        .where(where)
        .orderBy(desc(webhookEndpoints.createdAt))
        .limit(100);
      return rows.map(mapEndpoint);
    });
  }

  async findById(
    id: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return dbTry(async () => {
      const [row] = await this.db
        .select()
        .from(webhookEndpoints)
        .where(eq(webhookEndpoints.id, id));
      return row ? mapEndpoint(row) : null;
    });
  }

  async create(
    input: CreateWebhookInput,
    secret: string,
  ): Promise<Result<WebhookEndpointItem, DbError>> {
    return dbTry(async () => {
      const [created] = await this.db
        .insert(webhookEndpoints)
        .values({
          id: `wh_${crypto.randomUUID().slice(0, 8)}`,
          ...input,
          secret,
          status: "active",
        })
        .returning();
      if (!created) throw new Error("Failed to insert webhook");
      return mapEndpoint(created);
    });
  }

  async update(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return dbTry(async () => {
      const [updated] = await this.db
        .update(webhookEndpoints)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(webhookEndpoints.id, id))
        .returning();
      return updated ? mapEndpoint(updated) : null;
    });
  }

  async remove(id: string): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db.delete(webhookEndpoints).where(eq(webhookEndpoints.id, id));
    });
  }

  async rotateSecret(
    id: string,
    secret: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return dbTry(async () => {
      const [updated] = await this.db
        .update(webhookEndpoints)
        .set({ secret, updatedAt: new Date() })
        .where(eq(webhookEndpoints.id, id))
        .returning();
      return updated ? mapEndpoint(updated) : null;
    });
  }

  async listDeliveries(
    endpointId: string,
  ): Promise<Result<WebhookDeliveryItem[], DbError>> {
    return dbTry(async () => {
      const rows = await this.db
        .select()
        .from(webhookDeliveries)
        .where(eq(webhookDeliveries.endpointId, endpointId))
        .orderBy(desc(webhookDeliveries.createdAt))
        .limit(100);
      return rows.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() }));
    });
  }

  async findDeliveryById(
    deliveryId: string,
  ): Promise<Result<WebhookDeliveryItem | null, DbError>> {
    return dbTry(async () => {
      const [row] = await this.db
        .select()
        .from(webhookDeliveries)
        .where(eq(webhookDeliveries.id, deliveryId));
      return row ? { ...row, createdAt: row.createdAt.toISOString() } : null;
    });
  }

  async recordDelivery(
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await this.db.transaction(async (tx) => {
        await tx
          .insert(webhookDeliveries)
          .values({ ...delivery, createdAt: new Date() });
        if (updateEndpointLastDelivery) {
          await tx
            .update(webhookEndpoints)
            .set({ lastDeliveryAt: new Date() })
            .where(eq(webhookEndpoints.id, delivery.endpointId));
        }
      });
    });
  }
}

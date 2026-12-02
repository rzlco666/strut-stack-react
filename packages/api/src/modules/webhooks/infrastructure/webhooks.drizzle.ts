import type {
  CreateWebhookInput,
  Result,
  UpdateWebhookInput,
  WebhookDeliveryItem,
  WebhookEndpointItem,
} from "@strut/core";
import { type StrutDb, withSystemDb, withTenantDb } from "@strut/db";
import {
  webhookDeliveries,
  webhookEndpoints,
  workspaces,
} from "@strut/db/schema";
import { and, count, desc, eq } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { WebhooksRepository } from "../domain/webhooks.port";

function mapEndpoint(
  r: typeof webhookEndpoints.$inferSelect,
): WebhookEndpointItem {
  return {
    id: r.id,
    workspaceId: r.workspaceId,
    name: r.name,
    url: r.url,
    secret: r.secret,
    events: r.events,
    status: r.status,
    description: r.description,
    lastDeliveryAt: r.lastDeliveryAt ? r.lastDeliveryAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapDelivery(
  r: typeof webhookDeliveries.$inferSelect,
): WebhookDeliveryItem {
  return {
    id: r.id,
    endpointId: r.endpointId,
    eventType: r.eventType,
    statusCode: r.statusCode,
    latencyMs: r.latencyMs,
    success: r.success,
    attemptCount: r.attemptCount,
    requestHeaders: r.requestHeaders,
    payload: r.payload,
    responseBody: r.responseBody,
    createdAt: r.createdAt.toISOString(),
  };
}

export class DrizzleWebhooksRepository implements WebhooksRepository {
  constructor(private readonly db: StrutDb) {}

  async list(
    workspaceId: string,
  ): Promise<Result<WebhookEndpointItem[], DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select()
          .from(webhookEndpoints)
          .where(eq(webhookEndpoints.workspaceId, workspaceId))
          .orderBy(desc(webhookEndpoints.createdAt))
          .limit(50);
        return rows.map(mapEndpoint);
      }),
    );
  }

  async findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [r] = await tx
          .select()
          .from(webhookEndpoints)
          .where(
            and(
              eq(webhookEndpoints.workspaceId, workspaceId),
              eq(webhookEndpoints.id, id),
            ),
          );
        return r ? mapEndpoint(r) : null;
      }),
    );
  }

  async countEndpoints(workspaceId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .select({ c: count() })
          .from(webhookEndpoints)
          .where(eq(webhookEndpoints.workspaceId, workspaceId));
        return row?.c ?? 0;
      }),
    );
  }

  async getWebhookLimit(workspaceId: string) {
    return dbTry(() =>
      withSystemDb(this.db, async (tx) => {
        const [row] = await tx
          .select({ webhookLimit: workspaces.webhookLimit })
          .from(workspaces)
          .where(eq(workspaces.id, workspaceId));
        return row?.webhookLimit ?? 20;
      }),
    );
  }

  async create(
    workspaceId: string,
    input: CreateWebhookInput,
    secret: string,
  ): Promise<Result<WebhookEndpointItem, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .insert(webhookEndpoints)
          .values({
            id: `wh_${crypto.randomUUID().slice(0, 8)}`,
            workspaceId,
            name: input.name,
            url: input.url,
            secret,
            events: input.events,
            status: "active",
            description: input.description ?? null,
          })
          .returning();
        if (!row) throw new Error("Failed to create webhook");
        return mapEndpoint(row);
      }),
    );
  }

  async update(
    workspaceId: string,
    id: string,
    input: UpdateWebhookInput,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .update(webhookEndpoints)
          .set({
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.url !== undefined ? { url: input.url } : {}),
            ...(input.events !== undefined ? { events: input.events } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.description !== undefined
              ? { description: input.description }
              : {}),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(webhookEndpoints.workspaceId, workspaceId),
              eq(webhookEndpoints.id, id),
            ),
          )
          .returning();
        return row ? mapEndpoint(row) : null;
      }),
    );
  }

  async remove(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .delete(webhookEndpoints)
          .where(
            and(
              eq(webhookEndpoints.workspaceId, workspaceId),
              eq(webhookEndpoints.id, id),
            ),
          )
          .returning({ id: webhookEndpoints.id });
        return rows.length > 0;
      }),
    );
  }

  async rotateSecret(
    workspaceId: string,
    id: string,
    secret: string,
  ): Promise<Result<WebhookEndpointItem | null, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .update(webhookEndpoints)
          .set({ secret, updatedAt: new Date() })
          .where(
            and(
              eq(webhookEndpoints.workspaceId, workspaceId),
              eq(webhookEndpoints.id, id),
            ),
          )
          .returning();
        return row ? mapEndpoint(row) : null;
      }),
    );
  }

  async listDeliveries(
    workspaceId: string,
    endpointId: string,
  ): Promise<Result<WebhookDeliveryItem[], DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select()
          .from(webhookDeliveries)
          .where(
            and(
              eq(webhookDeliveries.workspaceId, workspaceId),
              eq(webhookDeliveries.endpointId, endpointId),
            ),
          )
          .orderBy(desc(webhookDeliveries.createdAt))
          .limit(50);
        return rows.map(mapDelivery);
      }),
    );
  }

  async findDeliveryById(
    workspaceId: string,
    deliveryId: string,
  ): Promise<Result<WebhookDeliveryItem | null, DbError>> {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [r] = await tx
          .select()
          .from(webhookDeliveries)
          .where(
            and(
              eq(webhookDeliveries.workspaceId, workspaceId),
              eq(webhookDeliveries.id, deliveryId),
            ),
          );
        return r ? mapDelivery(r) : null;
      }),
    );
  }

  async recordDelivery(
    workspaceId: string,
    delivery: WebhookDeliveryItem,
    updateEndpointLastDelivery: boolean,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withTenantDb(this.db, workspaceId, async (tx) => {
        await tx.insert(webhookDeliveries).values({
          id: delivery.id,
          workspaceId,
          endpointId: delivery.endpointId,
          eventType: delivery.eventType,
          statusCode: delivery.statusCode,
          latencyMs: delivery.latencyMs,
          success: delivery.success,
          attemptCount: delivery.attemptCount,
          requestHeaders: delivery.requestHeaders ?? null,
          payload: delivery.payload,
          responseBody: delivery.responseBody ?? null,
        });
        if (updateEndpointLastDelivery) {
          await tx
            .update(webhookEndpoints)
            .set({ lastDeliveryAt: new Date() })
            .where(
              and(
                eq(webhookEndpoints.workspaceId, workspaceId),
                eq(webhookEndpoints.id, delivery.endpointId),
              ),
            );
        }
      });
    });
  }
}

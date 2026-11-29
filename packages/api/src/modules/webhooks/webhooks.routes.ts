import { CreateWebhookSchema, UpdateWebhookSchema } from "@strut/core";
import { type createDb, webhookDeliveries, webhookEndpoints } from "@strut/db";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../lib/auth-middleware";
import { AppError } from "../../lib/errors";
import { validate } from "../../lib/validate";
import type { MemoryStore } from "../../shared/memory-store";
import type { AuditLogger } from "../../shared/ports";

function maskSecret(secret: string): string {
  return secret.length <= 15 ? "whsec_••••" : `${secret.slice(0, 15)}••••`;
}

type DbClient = ReturnType<typeof createDb>;

async function signHmacSha256(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body),
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function createWebhooksRoutes(
  store: MemoryStore,
  db: DbClient | null,
  audit: AuditLogger,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("webhooks:read"), async (c) => {
    const workspaceId = c.req.query("workspaceId");
    if (db) {
      const rows = await db
        .select()
        .from(webhookEndpoints)
        .orderBy(desc(webhookEndpoints.createdAt));
      return c.json(
        rows
          .filter((w) =>
            !workspaceId || workspaceId === "all"
              ? true
              : w.workspaceId === workspaceId,
          )
          .map((w) => ({
            ...w,
            secret: maskSecret(w.secret),
            lastDeliveryAt: w.lastDeliveryAt?.toISOString() ?? null,
            createdAt: w.createdAt.toISOString(),
            updatedAt: w.updatedAt.toISOString(),
          })),
      );
    }
    return c.json(
      store.webhooks
        .filter((w) =>
          !workspaceId || workspaceId === "all"
            ? true
            : w.workspaceId === workspaceId,
        )
        .map((w) => ({ ...w, secret: maskSecret(w.secret) })),
    );
  });

  app.post(
    "/",
    requirePermission("webhooks:manage"),
    validate("json", CreateWebhookSchema),
    async (c) => {
      const actor = c.get("authUser");
      const input = c.req.valid("json");
      const id = `wh_${crypto.randomUUID().slice(0, 8)}`;
      const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
      const now = new Date();

      if (db) {
        const [created] = await db
          .insert(webhookEndpoints)
          .values({ id, ...input, secret, status: "active" })
          .returning();
        if (!created)
          throw new AppError("INTERNAL_ERROR", "Insert failed", 500);
        await audit.log({
          actorId: actor.id,
          actorEmail: actor.email,
          action: "webhooks.create",
          resource: "webhooks",
          targetId: id,
          severity: "info",
          metadata: { after: { name: input.name, url: input.url } },
        });
        return c.json(
          {
            ...created,
            lastDeliveryAt: null,
            createdAt: created.createdAt.toISOString(),
            updatedAt: created.updatedAt.toISOString(),
          },
          201,
        );
      }

      const created = {
        id,
        workspaceId: input.workspaceId,
        name: input.name,
        url: input.url,
        secret,
        events: input.events,
        status: "active" as const,
        description: input.description ?? null,
        lastDeliveryAt: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      store.webhooks.unshift(created);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "webhooks.create",
        resource: "webhooks",
        targetId: id,
        severity: "info",
        metadata: { after: { name: input.name, url: input.url } },
      });
      return c.json(created, 201);
    },
  );

  app.patch(
    "/:id",
    requirePermission("webhooks:manage"),
    validate("json", UpdateWebhookSchema),
    async (c) => {
      const id = c.req.param("id");
      const input = c.req.valid("json");
      if (db) {
        const [updated] = await db
          .update(webhookEndpoints)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(webhookEndpoints.id, id))
          .returning();
        if (!updated) throw new AppError("NOT_FOUND", "Webhook not found", 404);
        return c.json({
          ...updated,
          secret: maskSecret(updated.secret),
          lastDeliveryAt: updated.lastDeliveryAt?.toISOString() ?? null,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        });
      }
      const idx = store.webhooks.findIndex((w) => w.id === id);
      if (idx < 0) throw new AppError("NOT_FOUND", "Webhook not found", 404);
      const current = store.webhooks[idx];
      if (!current) throw new AppError("NOT_FOUND", "Webhook not found", 404);
      const updated = {
        ...current,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      store.webhooks[idx] = updated;
      return c.json({ ...updated, secret: maskSecret(updated.secret) });
    },
  );

  app.delete("/:id", requirePermission("webhooks:manage"), async (c) => {
    const id = c.req.param("id");
    if (db) {
      await db.delete(webhookEndpoints).where(eq(webhookEndpoints.id, id));
      return c.json({ ok: true });
    }
    store.webhooks = store.webhooks.filter((w) => w.id !== id);
    return c.json({ ok: true });
  });

  app.post(
    "/:id/rotate-secret",
    requirePermission("webhooks:manage"),
    async (c) => {
      const id = c.req.param("id");
      const secret = `whsec_live_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
      if (db) {
        const [updated] = await db
          .update(webhookEndpoints)
          .set({ secret, updatedAt: new Date() })
          .where(eq(webhookEndpoints.id, id))
          .returning();
        if (!updated) throw new AppError("NOT_FOUND", "Webhook not found", 404);
        return c.json({
          ...updated,
          lastDeliveryAt: updated.lastDeliveryAt?.toISOString() ?? null,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        });
      }
      const idx = store.webhooks.findIndex((w) => w.id === id);
      if (idx < 0) throw new AppError("NOT_FOUND", "Webhook not found", 404);
      const current = store.webhooks[idx];
      if (!current) throw new AppError("NOT_FOUND", "Webhook not found", 404);
      store.webhooks[idx] = {
        ...current,
        secret,
        updatedAt: new Date().toISOString(),
      };
      return c.json(store.webhooks[idx]);
    },
  );

  app.get("/:id/deliveries", requirePermission("webhooks:read"), async (c) => {
    const endpointId = c.req.param("id");
    if (db) {
      const rows = await db
        .select()
        .from(webhookDeliveries)
        .where(eq(webhookDeliveries.endpointId, endpointId))
        .orderBy(desc(webhookDeliveries.createdAt));
      return c.json(
        rows.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() })),
      );
    }
    return c.json(
      store.webhookDeliveries
        .filter((d) => d.endpointId === endpointId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  });

  app.post("/:id/test", requirePermission("webhooks:manage"), async (c) => {
    const id = c.req.param("id");
    const ep = db
      ? (
          await db
            .select()
            .from(webhookEndpoints)
            .where(eq(webhookEndpoints.id, id))
        )[0]
      : store.webhooks.find((w) => w.id === id);
    if (!ep) throw new AppError("NOT_FOUND", "Webhook not found", 404);

    const payload = {
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      type: ep.events[0] ?? "system.ping",
      workspaceId: ep.workspaceId,
      data: { test: true, timestamp: new Date().toISOString() },
    };
    const ts = Math.floor(Date.now() / 1000);
    const sig = await signHmacSha256(
      ep.secret,
      `${ts}.${JSON.stringify(payload)}`,
    );
    const delivery = {
      id: `whd_${crypto.randomUUID().slice(0, 8)}`,
      endpointId: ep.id,
      eventType: payload.type,
      statusCode: 200,
      latencyMs: 84,
      success: true,
      attemptCount: 1,
      requestHeaders: {
        "content-type": "application/json",
        "x-strut-signature": `t=${ts},v1=${sig.slice(0, 24)}…`,
      },
      payload,
      responseBody: '{"ok":true,"mode":"simulated_hmac"}',
      createdAt: new Date().toISOString(),
    };

    if (db) {
      await db
        .insert(webhookDeliveries)
        .values({ ...delivery, createdAt: new Date() });
      await db
        .update(webhookEndpoints)
        .set({ lastDeliveryAt: new Date() })
        .where(eq(webhookEndpoints.id, ep.id));
    } else {
      store.webhookDeliveries.unshift(delivery);
      const idx = store.webhooks.findIndex((w) => w.id === ep.id);
      const current = idx >= 0 ? store.webhooks[idx] : undefined;
      if (current) {
        store.webhooks[idx] = {
          ...current,
          lastDeliveryAt: delivery.createdAt,
        };
      }
    }
    return c.json(delivery, 201);
  });

  app.post(
    "/deliveries/:deliveryId/replay",
    requirePermission("webhooks:manage"),
    async (c) => {
      const deliveryId = c.req.param("deliveryId");
      const orig = db
        ? (
            await db
              .select()
              .from(webhookDeliveries)
              .where(eq(webhookDeliveries.id, deliveryId))
          )[0]
        : store.webhookDeliveries.find((d) => d.id === deliveryId);
      if (!orig) throw new AppError("NOT_FOUND", "Delivery not found", 404);

      const replayed = {
        id: `whd_${crypto.randomUUID().slice(0, 8)}`,
        endpointId: orig.endpointId,
        eventType: orig.eventType,
        statusCode: 200,
        latencyMs: 76,
        success: true,
        attemptCount: orig.attemptCount + 1,
        requestHeaders: orig.requestHeaders,
        payload: orig.payload,
        responseBody: '{"ok":true,"replayed":true}',
        createdAt: new Date().toISOString(),
      };
      if (db) {
        await db
          .insert(webhookDeliveries)
          .values({ ...replayed, createdAt: new Date() });
      } else {
        store.webhookDeliveries.unshift(replayed);
      }
      return c.json(replayed, 201);
    },
  );

  return app;
}

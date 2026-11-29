import { CreateWebhookSchema, UpdateWebhookSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { validate } from "../../../lib/validate";
import type { WebhooksService } from "../application/webhooks.service";

export function createWebhooksRoutes(service: WebhooksService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("webhooks:read"), async (c) => {
    return c.json(await service.list(c.req.query("workspaceId")));
  });

  app.post(
    "/",
    requirePermission("webhooks:manage"),
    validate("json", CreateWebhookSchema),
    async (c) => {
      return c.json(
        await service.create(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.patch(
    "/:id",
    requirePermission("webhooks:manage"),
    validate("json", UpdateWebhookSchema),
    async (c) => {
      return c.json(
        await service.update(c.req.param("id"), c.req.valid("json")),
      );
    },
  );

  app.delete("/:id", requirePermission("webhooks:manage"), async (c) => {
    await service.remove(c.req.param("id"));
    return c.json({ ok: true });
  });

  app.post(
    "/:id/rotate-secret",
    requirePermission("webhooks:manage"),
    async (c) => {
      return c.json(await service.rotateSecret(c.req.param("id")));
    },
  );

  app.get("/:id/deliveries", requirePermission("webhooks:read"), async (c) => {
    return c.json(await service.listDeliveries(c.req.param("id")));
  });

  app.post("/:id/test", requirePermission("webhooks:manage"), async (c) => {
    return c.json(
      await service.sendTest(c.req.param("id"), c.req.raw.signal),
      201,
    );
  });

  app.post(
    "/deliveries/:deliveryId/replay",
    requirePermission("webhooks:manage"),
    async (c) => {
      return c.json(
        await service.replay(c.req.param("deliveryId"), c.req.raw.signal),
        201,
      );
    },
  );

  return app;
}

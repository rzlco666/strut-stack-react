import { CreateWebhookSchema, UpdateWebhookSchema } from "@strut/core/schemas";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import {
  actor,
  respondResult,
  respondVoidResult,
  tenant,
  validate,
} from "../../../lib/respond";
import type { WebhooksService } from "../application/webhooks.service";

export function createWebhooksRoutes(service: WebhooksService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("webhooks:read"), async (c) =>
      respondResult(c, await service.list(tenant(c))),
    )
    .get("/:id", requirePermission("webhooks:read"), async (c) =>
      respondResult(c, await service.findById(tenant(c), c.req.param("id"))),
    )
    .post(
      "/",
      requirePermission("webhooks:manage"),
      validate("json", CreateWebhookSchema),
      async (c) =>
        respondResult(
          c,
          await service.create(actor(c), c.req.valid("json")),
          201,
        ),
    )
    .patch(
      "/:id",
      requirePermission("webhooks:manage"),
      validate("json", UpdateWebhookSchema),
      async (c) =>
        respondResult(
          c,
          await service.update(
            actor(c),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        ),
    )
    .delete("/:id", requirePermission("webhooks:manage"), async (c) =>
      respondVoidResult(c, await service.remove(actor(c), c.req.param("id"))),
    )
    .post(
      "/:id/rotate-secret",
      requirePermission("webhooks:manage"),
      async (c) =>
        respondResult(
          c,
          await service.rotateSecret(actor(c), c.req.param("id")),
        ),
    )
    .get("/:id/deliveries", requirePermission("webhooks:read"), async (c) =>
      respondResult(
        c,
        await service.listDeliveries(tenant(c), c.req.param("id")),
      ),
    )
    .post("/:id/test", requirePermission("webhooks:manage"), async (c) =>
      respondResult(
        c,
        await service.sendTest(tenant(c), c.req.param("id"), c.req.raw.signal),
        201,
      ),
    )
    .post(
      "/deliveries/:deliveryId/replay",
      requirePermission("webhooks:manage"),
      async (c) =>
        respondResult(
          c,
          await service.replay(
            tenant(c),
            c.req.param("deliveryId"),
            c.req.raw.signal,
          ),
          201,
        ),
    );
}

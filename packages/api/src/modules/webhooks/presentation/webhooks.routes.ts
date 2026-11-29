import { CreateWebhookSchema, UpdateWebhookSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { WebhooksService } from "../application/webhooks.service";

export function createWebhooksRoutes(service: WebhooksService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("webhooks:read"), async (c) =>
      respondResult(c, await service.list(c.req.query("workspaceId"))),
    )
    .post(
      "/",
      requirePermission("webhooks:manage"),
      validate("json", CreateWebhookSchema),
      async (c) =>
        respondResult(
          c,
          await service.create(c.get("authUser"), c.req.valid("json")),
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
          await service.update(c.req.param("id"), c.req.valid("json")),
        ),
    )
    .delete("/:id", requirePermission("webhooks:manage"), async (c) => {
      const res = await service.remove(c.req.param("id"));
      return respondResult(c, res.ok ? { ok: true, data: { ok: true } } : res);
    })
    .post(
      "/:id/rotate-secret",
      requirePermission("webhooks:manage"),
      async (c) =>
        respondResult(c, await service.rotateSecret(c.req.param("id"))),
    )
    .get("/:id/deliveries", requirePermission("webhooks:read"), async (c) =>
      respondResult(c, await service.listDeliveries(c.req.param("id"))),
    )
    .post("/:id/test", requirePermission("webhooks:manage"), async (c) =>
      respondResult(
        c,
        await service.sendTest(c.req.param("id"), c.req.raw.signal),
        201,
      ),
    )
    .post(
      "/deliveries/:deliveryId/replay",
      requirePermission("webhooks:manage"),
      async (c) =>
        respondResult(
          c,
          await service.replay(c.req.param("deliveryId"), c.req.raw.signal),
          201,
        ),
    );
}

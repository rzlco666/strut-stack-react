import { AuditQuerySchema } from "@strut/core/schemas";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult, tenant, validate } from "../../../lib/respond";
import type { AuditService } from "../application/audit.service";

export function createAuditRoutes(service: AuditService) {
  return new Hono<AuthEnv>()
    .get(
      "/",
      requirePermission("audit:read"),
      validate("query", AuditQuerySchema),
      async (c) =>
        respondResult(c, await service.list(tenant(c), c.req.valid("query"))),
    )
    .get("/:id", requirePermission("audit:read"), async (c) =>
      respondResult(c, await service.findById(tenant(c), c.req.param("id"))),
    );
}

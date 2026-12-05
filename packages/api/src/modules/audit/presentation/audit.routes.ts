import { AuditQuerySchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { AuditService } from "../application/audit.service";

export function createAuditRoutes(service: AuditService) {
  return new Hono<AuthEnv>()
    .get(
      "/",
      requirePermission("audit:read"),
      validate("query", AuditQuerySchema),
      async (c) =>
        respondResult(
          c,
          await service.list(
            c.get("authUser").activeWorkspaceId,
            c.req.valid("query"),
          ),
        ),
    )
    .get("/:id", requirePermission("audit:read"), async (c) =>
      respondResult(
        c,
        await service.findById(
          c.get("authUser").activeWorkspaceId,
          c.req.param("id"),
        ),
      ),
    );
}

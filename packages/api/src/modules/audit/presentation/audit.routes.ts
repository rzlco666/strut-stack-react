import { AuditQuerySchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import type { AuditService } from "../application/audit.service";

export function createAuditRoutes(service: AuditService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("audit:read"), async (c) => {
    const query = AuditQuerySchema.parse(c.req.query());
    const result = await service.list(query);
    return c.json(result);
  });

  return app;
}

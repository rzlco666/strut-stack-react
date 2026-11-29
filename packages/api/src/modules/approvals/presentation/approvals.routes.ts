import { CreateApprovalSchema, DecideApprovalSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { validate } from "../../../lib/validate";
import type { ApprovalsService } from "../application/approvals.service";

export function createApprovalsRoutes(service: ApprovalsService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("approvals:read"), async (c) => {
    return c.json(
      await service.list({
        status: c.req.query("status"),
        workspaceId: c.req.query("workspaceId"),
      }),
    );
  });

  app.post(
    "/",
    requirePermission("approvals:create"),
    validate("json", CreateApprovalSchema),
    async (c) => {
      return c.json(
        await service.create(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.post(
    "/:id/decide",
    requirePermission("approvals:decide"),
    validate("json", DecideApprovalSchema),
    async (c) => {
      return c.json(
        await service.decide(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      );
    },
  );

  return app;
}

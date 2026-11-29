import { CreateApprovalSchema, DecideApprovalSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { ApprovalsService } from "../application/approvals.service";

export function createApprovalsRoutes(service: ApprovalsService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("approvals:read"), async (c) => {
      const status = c.req.query("status");
      const workspaceId = c.req.query("workspaceId");
      return respondResult(
        c,
        await service.list({
          ...(status ? { status } : {}),
          ...(workspaceId ? { workspaceId } : {}),
        }),
      );
    })
    .post(
      "/",
      requirePermission("approvals:create"),
      validate("json", CreateApprovalSchema),
      async (c) =>
        respondResult(
          c,
          await service.create(c.get("authUser"), c.req.valid("json")),
          201,
        ),
    )
    .post(
      "/:id/decide",
      requirePermission("approvals:decide"),
      validate("json", DecideApprovalSchema),
      async (c) =>
        respondResult(
          c,
          await service.decide(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        ),
    );
}

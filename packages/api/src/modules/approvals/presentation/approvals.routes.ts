import {
  ApprovalsListQuerySchema,
  CreateApprovalSchema,
  DecideApprovalSchema,
} from "@strut/core/schemas";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { actor, respondResult, tenant, validate } from "../../../lib/respond";
import type { ApprovalsService } from "../application/approvals.service";

export function createApprovalsRoutes(service: ApprovalsService) {
  return new Hono<AuthEnv>()
    .get(
      "/",
      requirePermission("approvals:read"),
      validate("query", ApprovalsListQuerySchema),
      async (c) =>
        respondResult(c, await service.list(tenant(c), c.req.valid("query"))),
    )
    .get("/policies", requirePermission("approvals:read"), (c) =>
      c.json({ policies: service.getDecisionPolicies() }),
    )
    .get("/:id", requirePermission("approvals:read"), async (c) =>
      respondResult(c, await service.findById(tenant(c), c.req.param("id"))),
    )
    .post(
      "/",
      requirePermission("approvals:create"),
      validate("json", CreateApprovalSchema),
      async (c) =>
        respondResult(
          c,
          await service.create(actor(c), c.req.valid("json")),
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
            actor(c),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        ),
    );
}

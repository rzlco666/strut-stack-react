import { CreateWorkspaceSchema, UpdateWorkspaceSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { WorkspacesService } from "../application/workspaces.service";

export function createWorkspacesRoutes(service: WorkspacesService) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("workspaces:read"), async (c) =>
      respondResult(c, await service.list()),
    )
    .post(
      "/",
      requirePermission("workspaces:manage"),
      validate("json", CreateWorkspaceSchema),
      async (c) =>
        respondResult(
          c,
          await service.create(c.get("authUser"), c.req.valid("json")),
          201,
        ),
    )
    .patch(
      "/:id",
      requirePermission("workspaces:manage"),
      validate("json", UpdateWorkspaceSchema),
      async (c) =>
        respondResult(
          c,
          await service.update(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        ),
    );
}

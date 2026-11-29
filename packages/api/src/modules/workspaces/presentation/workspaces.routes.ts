import { CreateWorkspaceSchema, UpdateWorkspaceSchema } from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { validate } from "../../../lib/validate";
import type { WorkspacesService } from "../application/workspaces.service";

export function createWorkspacesRoutes(service: WorkspacesService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("workspaces:read"), async (c) => {
    return c.json(await service.list());
  });

  app.post(
    "/",
    requirePermission("workspaces:manage"),
    validate("json", CreateWorkspaceSchema),
    async (c) => {
      return c.json(
        await service.create(c.get("authUser"), c.req.valid("json")),
        201,
      );
    },
  );

  app.patch(
    "/:id",
    requirePermission("workspaces:manage"),
    validate("json", UpdateWorkspaceSchema),
    async (c) => {
      return c.json(
        await service.update(
          c.get("authUser"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      );
    },
  );

  return app;
}

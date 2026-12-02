import {
  CreateWorkspaceSchema,
  SwitchWorkspaceInputSchema,
  UpdateWorkspaceSchema,
} from "@strut/core";
import { type Context, Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { WorkspacesService } from "../application/workspaces.service";

export function createWorkspacesRoutes(
  service: WorkspacesService,
  resolveMe: (c: Context<AuthEnv>) => Promise<Response>,
) {
  return new Hono<AuthEnv>()
    .get("/", requirePermission("workspaces:read"), async (c) =>
      respondResult(c, await service.list(c.get("authUser"))),
    )
    .post(
      "/switch",
      validate("json", SwitchWorkspaceInputSchema),
      async (c) => {
        const res = await service.switchWorkspace(
          c.get("authUser"),
          c.req.valid("json").workspaceId,
        );
        if (!res.ok) return respondResult(c, res);
        return resolveMe(c);
      },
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

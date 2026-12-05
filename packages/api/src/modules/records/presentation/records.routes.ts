import {
  BulkRecordActionInputSchema,
  CreateCommentInputSchema,
  CreateRecordInputSchema,
  CreateSavedViewInputSchema,
  ImportRecordsInputSchema,
  ok,
  RecordsQuerySchema,
  UpdateRecordInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import { respondResult } from "../../../lib/respond";
import { validate } from "../../../lib/validate";
import type { RecordsService } from "../application/records.service";

export function createRecordsRoutes(service: RecordsService) {
  return new Hono<AuthEnv>()
    .get(
      "/",
      requirePermission("records:read"),
      validate("query", RecordsQuerySchema),
      async (c) => {
        return respondResult(
          c,
          await service.list(
            c.get("authUser").activeWorkspaceId,
            c.req.valid("query"),
          ),
        );
      },
    )
    .get("/views", requirePermission("records:read"), async (c) => {
      const u = c.get("authUser");
      return respondResult(
        c,
        await service.listViews(u.activeWorkspaceId, u.id),
      );
    })
    .get("/:id", requirePermission("records:read"), async (c) =>
      respondResult(
        c,
        await service.findById(
          c.get("authUser").activeWorkspaceId,
          c.req.param("id"),
        ),
      ),
    )
    .delete("/:id", requirePermission("records:delete"), async (c) =>
      respondResult(
        c,
        await service.remove(c.get("authUser"), c.req.param("id")),
      ),
    )
    .post(
      "/views",
      requirePermission("records:read"),
      validate("json", CreateSavedViewInputSchema),
      async (c) => {
        const u = c.get("authUser");
        const body = c.req.valid("json");
        return respondResult(
          c,
          await service.createView(
            u.activeWorkspaceId,
            u.id,
            body.name,
            body.filters,
          ),
          201,
        );
      },
    )
    .delete("/views/:viewId", requirePermission("records:read"), async (c) => {
      const u = c.get("authUser");
      const res = await service.deleteView(
        u.activeWorkspaceId,
        u.id,
        c.req.param("viewId"),
      );
      if (!res.ok) return respondResult(c, res);
      return respondResult(c, ok({ ok: true }));
    })
    .post(
      "/import",
      requirePermission("records:create"),
      validate("json", ImportRecordsInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.importMany(
            c.get("authUser"),
            c.req.valid("json").items,
          ),
          201,
        );
      },
    )
    .get("/:id/comments", requirePermission("records:read"), async (c) => {
      return respondResult(
        c,
        await service.listComments(
          c.get("authUser").activeWorkspaceId,
          c.req.param("id"),
        ),
      );
    })
    .post(
      "/:id/comments",
      requirePermission("records:update"),
      validate("json", CreateCommentInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.addComment(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json").body,
          ),
          201,
        );
      },
    )
    .post(
      "/",
      requirePermission("records:create"),
      validate("json", CreateRecordInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.create(c.get("authUser"), c.req.valid("json")),
          201,
        );
      },
    )
    .patch(
      "/:id",
      requirePermission("records:update"),
      validate("json", UpdateRecordInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.update(
            c.get("authUser"),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        );
      },
    )
    .post(
      "/bulk",
      requirePermission("records:update"),
      validate("json", BulkRecordActionInputSchema),
      async (c) => {
        return respondResult(
          c,
          await service.bulk(c.get("authUser"), c.req.valid("json")),
        );
      },
    );
}

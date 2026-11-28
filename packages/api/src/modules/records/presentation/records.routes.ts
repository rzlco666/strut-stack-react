import { zValidator } from "@hono/zod-validator";
import {
  BulkRecordActionInputSchema,
  CreateCommentInputSchema,
  CreateRecordInputSchema,
  CreateSavedViewInputSchema,
  ImportRecordsInputSchema,
  RecordsQuerySchema,
  UpdateRecordInputSchema,
} from "@strut/core";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../../lib/auth-middleware";
import type { RecordsService } from "../application/records.service";

export function createRecordsRoutes(service: RecordsService) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("records:read"), async (c) => {
    const query = RecordsQuerySchema.parse(c.req.query());
    const result = await service.list(query);
    return c.json(result);
  });

  app.get("/views", requirePermission("records:read"), async (c) => {
    const views = await service.listViews(c.get("authUser").id);
    return c.json(views);
  });

  app.post(
    "/views",
    requirePermission("records:read"),
    zValidator("json", CreateSavedViewInputSchema),
    async (c) => {
      const body = c.req.valid("json");
      const view = await service.createView(
        c.get("authUser").id,
        body.name,
        body.filters,
      );
      return c.json(view, 201);
    },
  );

  app.delete("/views/:viewId", requirePermission("records:read"), async (c) => {
    await service.deleteView(c.get("authUser").id, c.req.param("viewId"));
    return c.json({ ok: true });
  });

  app.post(
    "/import",
    requirePermission("records:create"),
    zValidator("json", ImportRecordsInputSchema),
    async (c) => {
      const result = await service.importMany(
        c.get("authUser"),
        c.req.valid("json").items,
      );
      return c.json(result, 201);
    },
  );

  app.get("/:id/comments", requirePermission("records:read"), async (c) => {
    const comments = await service.listComments(c.req.param("id"));
    return c.json(comments);
  });

  app.post(
    "/:id/comments",
    requirePermission("records:update"),
    zValidator("json", CreateCommentInputSchema),
    async (c) => {
      const comment = await service.addComment(
        c.get("authUser"),
        c.req.param("id"),
        c.req.valid("json").body,
      );
      return c.json(comment, 201);
    },
  );

  app.post(
    "/",
    requirePermission("records:create"),
    zValidator("json", CreateRecordInputSchema),
    async (c) => {
      const created = await service.create(
        c.get("authUser"),
        c.req.valid("json"),
      );
      return c.json(created, 201);
    },
  );

  app.patch(
    "/:id",
    requirePermission("records:update"),
    zValidator("json", UpdateRecordInputSchema),
    async (c) => {
      const updated = await service.update(
        c.get("authUser"),
        c.req.param("id"),
        c.req.valid("json"),
      );
      return c.json(updated);
    },
  );

  app.post(
    "/bulk",
    requirePermission("records:update"),
    zValidator("json", BulkRecordActionInputSchema),
    async (c) => {
      const res = await service.bulk(c.get("authUser"), c.req.valid("json"));
      return c.json(res);
    },
  );

  return app;
}

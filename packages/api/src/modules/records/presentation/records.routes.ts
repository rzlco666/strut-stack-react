import { zValidator } from "@hono/zod-validator";
import {
  BulkRecordActionInputSchema,
  CreateRecordInputSchema,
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

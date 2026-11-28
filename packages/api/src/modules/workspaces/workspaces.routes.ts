import { zValidator } from "@hono/zod-validator";
import { CreateWorkspaceSchema, UpdateWorkspaceSchema } from "@strut/core";
import { type createDb, workspaces } from "@strut/db";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../lib/auth-middleware";
import { AppError } from "../../lib/errors";
import type { MemoryStore } from "../../shared/memory-store";
import type { AuditLogger } from "../../shared/ports";

type DbClient = ReturnType<typeof createDb>;

export function createWorkspacesRoutes(
  store: MemoryStore,
  db: DbClient | null,
  audit: AuditLogger,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("workspaces:read"), async (c) => {
    if (db) {
      const rows = await db.select().from(workspaces);
      return c.json(
        rows.map((w) => ({
          ...w,
          createdAt: w.createdAt.toISOString(),
          updatedAt: w.updatedAt.toISOString(),
          usedSeats: store.users.length,
          usedRecords: store.records.length,
          usedWebhooks: 0,
          usedApiKeys: 0,
        })),
      );
    }
    return c.json(
      store.workspaces.map((w) => ({
        ...w,
        usedSeats: store.users.length,
        usedRecords: store.records.filter(
          (r) =>
            (r as { workspaceId?: string }).workspaceId === w.id ||
            w.id === "ws_core",
        ).length,
        usedWebhooks: store.webhooks.filter((wh) => wh.workspaceId === w.id)
          .length,
        usedApiKeys: store.apiKeys.length,
      })),
    );
  });

  app.post(
    "/",
    requirePermission("workspaces:manage"),
    zValidator("json", CreateWorkspaceSchema),
    async (c) => {
      const actor = c.get("authUser");
      const input = c.req.valid("json");
      const id = `ws_${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date();

      if (db) {
        const [created] = await db
          .insert(workspaces)
          .values({ id, ...input, domainVerified: false, status: "active" })
          .returning();
        if (!created)
          throw new AppError("INTERNAL_ERROR", "Insert failed", 500);
        await audit.log({
          actorId: actor.id,
          actorEmail: actor.email,
          action: "workspaces.create",
          resource: "workspaces",
          targetId: id,
          severity: "info",
          metadata: { after: input },
        });
        return c.json(
          {
            ...created,
            createdAt: created.createdAt.toISOString(),
            updatedAt: created.updatedAt.toISOString(),
            usedSeats: 1,
            usedRecords: 0,
            usedWebhooks: 0,
            usedApiKeys: 0,
          },
          201,
        );
      }

      if (store.workspaces.some((w) => w.slug === input.slug)) {
        throw new AppError("CONFLICT", "Workspace slug already exists", 409);
      }
      const created = {
        id,
        ...input,
        domainVerified: false,
        status: "active" as const,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      store.workspaces.push(created);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "workspaces.create",
        resource: "workspaces",
        targetId: id,
        severity: "info",
        metadata: { after: input },
      });
      return c.json(
        {
          ...created,
          usedSeats: 1,
          usedRecords: 0,
          usedWebhooks: 0,
          usedApiKeys: 0,
        },
        201,
      );
    },
  );

  app.patch(
    "/:id",
    requirePermission("workspaces:manage"),
    zValidator("json", UpdateWorkspaceSchema),
    async (c) => {
      const actor = c.get("authUser");
      const id = c.req.param("id");
      const input = c.req.valid("json");

      if (db) {
        const [updated] = await db
          .update(workspaces)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(workspaces.id, id))
          .returning();
        if (!updated)
          throw new AppError("NOT_FOUND", "Workspace not found", 404);
        await audit.log({
          actorId: actor.id,
          actorEmail: actor.email,
          action: "workspaces.update",
          resource: "workspaces",
          targetId: id,
          severity: "info",
          metadata: { after: input },
        });
        return c.json({
          ...updated,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
          usedSeats: 1,
          usedRecords: 0,
          usedWebhooks: 0,
          usedApiKeys: 0,
        });
      }

      const idx = store.workspaces.findIndex((w) => w.id === id);
      if (idx < 0) throw new AppError("NOT_FOUND", "Workspace not found", 404);
      const current = store.workspaces[idx];
      if (!current) throw new AppError("NOT_FOUND", "Workspace not found", 404);
      const before = { ...current };
      const updated = {
        ...current,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      store.workspaces[idx] = updated;
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "workspaces.update",
        resource: "workspaces",
        targetId: id,
        severity: "info",
        metadata: { before, after: input },
      });
      return c.json({
        ...updated,
        usedSeats: store.users.length,
        usedRecords: 0,
        usedWebhooks: store.webhooks.filter((wh) => wh.workspaceId === id)
          .length,
        usedApiKeys: store.apiKeys.length,
      });
    },
  );

  return app;
}

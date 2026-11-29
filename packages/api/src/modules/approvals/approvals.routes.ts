import {
  CreateApprovalSchema,
  DecideApprovalSchema,
  hasPermission,
  WILDCARD_PERMISSION,
} from "@strut/core";
import { approvalRequests, type createDb } from "@strut/db";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { type AuthEnv, requirePermission } from "../../lib/auth-middleware";
import { AppError } from "../../lib/errors";
import { validate } from "../../lib/validate";
import type { MemoryStore } from "../../shared/memory-store";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../../shared/ports";

function assertCanDecideApproval(
  actor: AuthContextUser,
  existing: { requesterId: string; assigneeRoleId: string; status: string },
) {
  if (existing.requesterId === actor.id) {
    throw new AppError(
      "FORBIDDEN",
      "You cannot decide your own approval request",
      403,
    );
  }
  const actorRoleIds = actor.effectiveRoleIds ?? actor.roles.map((r) => r.id);
  if (
    !hasPermission(actor.permissions, WILDCARD_PERMISSION) &&
    !actorRoleIds.includes(existing.assigneeRoleId)
  ) {
    throw new AppError(
      "FORBIDDEN",
      "You do not hold the assigned approver role",
      403,
    );
  }
  if (existing.status !== "pending") {
    throw new AppError(
      "CONFLICT",
      "Approval request has already been decided",
      409,
    );
  }
}

type DbClient = ReturnType<typeof createDb>;

export function createApprovalsRoutes(
  store: MemoryStore,
  db: DbClient | null,
  audit: AuditLogger,
  notifications: NotificationDispatcher,
) {
  const app = new Hono<AuthEnv>();

  app.get("/", requirePermission("approvals:read"), async (c) => {
    const status = c.req.query("status");
    const workspaceId = c.req.query("workspaceId");

    if (db) {
      const rows = await db
        .select()
        .from(approvalRequests)
        .orderBy(desc(approvalRequests.createdAt));
      return c.json(
        rows
          .filter((r) =>
            !status || status === "all" ? true : r.status === status,
          )
          .filter((r) =>
            !workspaceId || workspaceId === "all"
              ? true
              : r.workspaceId === workspaceId,
          )
          .map((r) => ({
            ...r,
            decidedAt: r.decidedAt?.toISOString() ?? null,
            slaDueAt: r.slaDueAt?.toISOString() ?? null,
            createdAt: r.createdAt.toISOString(),
            updatedAt: r.updatedAt.toISOString(),
          })),
      );
    }

    return c.json(
      store.approvals
        .filter((a) =>
          !status || status === "all" ? true : a.status === status,
        )
        .filter((a) =>
          !workspaceId || workspaceId === "all"
            ? true
            : a.workspaceId === workspaceId,
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  });

  app.post(
    "/",
    requirePermission("approvals:create"),
    validate("json", CreateApprovalSchema),
    async (c) => {
      const actor = c.get("authUser");
      const input = c.req.valid("json");
      const id = `apr_${crypto.randomUUID().slice(0, 8)}`;
      store.approvalSeq += 1;
      const code = `APR-${store.approvalSeq}`;
      const now = new Date();
      const slaDueAt = new Date(now.getTime() + input.slaHours * 3600_000);

      if (db) {
        const [created] = await db
          .insert(approvalRequests)
          .values({
            id,
            code,
            workspaceId: input.workspaceId,
            title: input.title,
            type: input.type,
            priority: input.priority,
            requesterId: actor.id,
            requesterName: actor.name,
            assigneeRoleId: input.assigneeRoleId,
            targetResource: input.targetResource,
            targetId: input.targetId,
            payloadBefore: input.payloadBefore ?? null,
            payloadAfter: input.payloadAfter ?? null,
            slaDueAt,
          })
          .returning();
        if (!created)
          throw new AppError("INTERNAL_ERROR", "Insert failed", 500);
        await audit.log({
          actorId: actor.id,
          actorEmail: actor.email,
          action: "approvals.create",
          resource: "approvals",
          targetId: id,
          severity: "info",
          metadata: { after: { code, title: input.title } },
        });
        return c.json(
          {
            ...created,
            decidedAt: null,
            slaDueAt: created.slaDueAt?.toISOString() ?? null,
            createdAt: created.createdAt.toISOString(),
            updatedAt: created.updatedAt.toISOString(),
          },
          201,
        );
      }

      const created = {
        id,
        workspaceId: input.workspaceId,
        code,
        title: input.title,
        type: input.type,
        status: "pending" as const,
        priority: input.priority,
        requesterId: actor.id,
        requesterName: actor.name,
        assigneeRoleId: input.assigneeRoleId,
        targetResource: input.targetResource,
        targetId: input.targetId,
        payloadBefore: input.payloadBefore ?? null,
        payloadAfter: input.payloadAfter ?? null,
        decisionNote: null,
        decidedBy: null,
        decidedAt: null,
        slaDueAt: slaDueAt.toISOString(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      store.approvals.unshift(created);
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "approvals.create",
        resource: "approvals",
        targetId: id,
        severity: "info",
        metadata: { after: { code, title: input.title } },
      });
      return c.json(created, 201);
    },
  );

  app.post(
    "/:id/decide",
    requirePermission("approvals:decide"),
    validate("json", DecideApprovalSchema),
    async (c) => {
      const actor = c.get("authUser");
      const id = c.req.param("id");
      const { decision, decisionNote } = c.req.valid("json");
      const now = new Date();

      if (db) {
        const [existing] = await db
          .select()
          .from(approvalRequests)
          .where(eq(approvalRequests.id, id));
        if (!existing)
          throw new AppError("NOT_FOUND", "Approval not found", 404);
        assertCanDecideApproval(actor, existing);
        const [updated] = await db
          .update(approvalRequests)
          .set({
            status: decision,
            decisionNote: decisionNote ?? null,
            decidedBy: actor.email,
            decidedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(approvalRequests.id, id),
              eq(approvalRequests.status, "pending"),
            ),
          )
          .returning();
        if (!updated)
          throw new AppError(
            "CONFLICT",
            "Approval request has already been decided",
            409,
          );
        await audit.log({
          actorId: actor.id,
          actorEmail: actor.email,
          action: `approvals.${decision}`,
          resource: "approvals",
          targetId: id,
          severity: decision === "rejected" ? "warning" : "info",
          metadata: {
            before: { status: existing.status },
            after: { status: decision, decisionNote },
          },
        });
        await notifications.dispatch({
          userId: existing.requesterId,
          titleKey: "approvals.title",
          bodyParams: { code: existing.code, decision },
          type: decision === "approved" ? "success" : "warning",
        });
        return c.json({
          ...updated,
          decidedAt: updated.decidedAt?.toISOString() ?? null,
          slaDueAt: updated.slaDueAt?.toISOString() ?? null,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        });
      }

      const idx = store.approvals.findIndex((a) => a.id === id);
      if (idx < 0) throw new AppError("NOT_FOUND", "Approval not found", 404);
      const existing = store.approvals[idx];
      if (!existing) throw new AppError("NOT_FOUND", "Approval not found", 404);
      assertCanDecideApproval(actor, existing);
      const updated = {
        ...existing,
        status: decision,
        decisionNote: decisionNote ?? null,
        decidedBy: actor.email,
        decidedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      store.approvals[idx] = updated;
      await audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: `approvals.${decision}`,
        resource: "approvals",
        targetId: id,
        severity: decision === "rejected" ? "warning" : "info",
        metadata: {
          before: { status: existing.status },
          after: { status: decision, decisionNote },
        },
      });
      await notifications.dispatch({
        userId: existing.requesterId,
        titleKey: "approvals.title",
        bodyParams: { code: existing.code, decision },
        type: decision === "approved" ? "success" : "warning",
      });
      return c.json(updated);
    },
  );

  return app;
}

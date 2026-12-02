import type {
  CreateWorkspaceInput,
  Result,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";
import { type StrutDb, withSystemDb } from "@strut/db";
import {
  apiKeys,
  appSettings,
  records,
  rolePermissions,
  roles,
  session,
  userRoles,
  webhookEndpoints,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import { buildTenantSystemRoles, SEED_SETTINGS } from "@strut/db/seed-data";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { type DbError, dbTry } from "../../../lib/domain-error";
import type { WorkspacesRepository } from "../domain/workspaces.port";

function mapWsRow(
  r: typeof workspaces.$inferSelect,
  usage: {
    seats: number;
    records: number;
    webhooks: number;
    apiKeys: number;
  },
): WorkspaceItem {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    plan: r.plan,
    domain: r.domain,
    domainVerified: r.domainVerified,
    region: r.region,
    seatLimit: r.seatLimit,
    recordLimit: r.recordLimit,
    webhookLimit: r.webhookLimit,
    status: r.status,
    usedSeats: usage.seats,
    usedRecords: usage.records,
    usedWebhooks: usage.webhooks,
    usedApiKeys: usage.apiKeys,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class DrizzleWorkspacesRepository implements WorkspacesRepository {
  constructor(private readonly db: StrutDb) {}

  async list(
    workspaceIds?: string[],
  ): Promise<Result<WorkspaceItem[], DbError>> {
    return dbTry(() =>
      withSystemDb(this.db, async (tx) => {
        if (workspaceIds && workspaceIds.length === 0) return [];
        const wsRows = workspaceIds
          ? await tx
              .select()
              .from(workspaces)
              .where(inArray(workspaces.id, workspaceIds))
          : await tx.select().from(workspaces);
        const seatCounts = await tx
          .select({ ws: workspaceMembers.workspaceId, c: count() })
          .from(workspaceMembers)
          .where(eq(workspaceMembers.status, "active"))
          .groupBy(workspaceMembers.workspaceId);
        const recCounts = await tx
          .select({ ws: records.workspaceId, c: count() })
          .from(records)
          .groupBy(records.workspaceId);
        const whCounts = await tx
          .select({ ws: webhookEndpoints.workspaceId, c: count() })
          .from(webhookEndpoints)
          .groupBy(webhookEndpoints.workspaceId);
        const keyCounts = await tx
          .select({ ws: apiKeys.workspaceId, c: count() })
          .from(apiKeys)
          .where(isNull(apiKeys.revokedAt))
          .groupBy(apiKeys.workspaceId);
        const seatMap = new Map(seatCounts.map((s) => [s.ws, s.c]));
        const recMap = new Map(recCounts.map((r) => [r.ws, r.c]));
        const whMap = new Map(whCounts.map((w) => [w.ws, w.c]));
        const keyMap = new Map(keyCounts.map((k) => [k.ws, k.c]));
        return wsRows.map((r) =>
          mapWsRow(r, {
            seats: seatMap.get(r.id) ?? 0,
            records: recMap.get(r.id) ?? 0,
            webhooks: whMap.get(r.id) ?? 0,
            apiKeys: keyMap.get(r.id) ?? 0,
          }),
        );
      }),
    );
  }

  async findById(id: string): Promise<Result<WorkspaceItem | null, DbError>> {
    const res = await this.list([id]);
    if (!res.ok) return res;
    return { ok: true, data: res.data[0] ?? null };
  }

  async create(
    input: CreateWorkspaceInput,
    creatorUserId: string,
  ): Promise<Result<WorkspaceItem, DbError>> {
    return dbTry(
      () =>
        withSystemDb(this.db, async (tx) => {
          const wsId = `ws_${crypto.randomUUID().slice(0, 8)}`;
          const [row] = await tx
            .insert(workspaces)
            .values({
              id: wsId,
              slug: input.slug,
              name: input.name,
              plan: input.plan,
              domain: input.domain,
              domainVerified: false,
              region: input.region,
              seatLimit: input.seatLimit,
              recordLimit: input.recordLimit,
              webhookLimit: input.webhookLimit,
              status: "active",
            })
            .returning();
          if (!row) throw new Error("Failed to create workspace");

          const sysRoles = buildTenantSystemRoles(wsId);
          for (const r of sysRoles) {
            await tx.insert(roles).values({
              id: r.id,
              workspaceId: wsId,
              slug: r.slug,
              name: r.name,
              description: r.description,
              isSystem: r.isSystem,
            });
            for (const code of r.permissions) {
              await tx.insert(rolePermissions).values({
                workspaceId: wsId,
                roleId: r.id,
                permissionCode: code,
              });
            }
          }

          const memberRole = sysRoles.find((r) => r.slug === "member");
          const adminRole = sysRoles.find((r) => r.slug === "tenant_admin");

          await tx.insert(appSettings).values({
            id: wsId,
            appName: input.name,
            tagline: SEED_SETTINGS.tagline,
            supportEmail: SEED_SETTINGS.supportEmail,
            glassIntensity: "liquid",
            allowPublicSignUp: false,
            defaultSignupRoleId: memberRole?.id ?? "",
            minPasswordLength: 8,
            sessionTtlHours: 168,
            maintenanceMode: false,
          });

          await tx.insert(workspaceMembers).values({
            workspaceId: wsId,
            userId: creatorUserId,
            status: "active",
          });
          if (adminRole) {
            await tx.insert(userRoles).values({
              workspaceId: wsId,
              userId: creatorUserId,
              roleId: adminRole.id,
            });
          }

          return mapWsRow(row, {
            seats: 1,
            records: 0,
            webhooks: 0,
            apiKeys: 0,
          });
        }),
      "Workspace slug already exists",
    );
  }

  async update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DbError>> {
    return dbTry(
      () =>
        withSystemDb(this.db, async (tx) => {
          const [row] = await tx
            .update(workspaces)
            .set({
              ...(input.name !== undefined ? { name: input.name } : {}),
              ...(input.slug !== undefined ? { slug: input.slug } : {}),
              ...(input.plan !== undefined ? { plan: input.plan } : {}),
              ...(input.domain !== undefined ? { domain: input.domain } : {}),
              ...(input.region !== undefined ? { region: input.region } : {}),
              ...(input.status !== undefined ? { status: input.status } : {}),
              ...(input.seatLimit !== undefined
                ? { seatLimit: input.seatLimit }
                : {}),
              ...(input.recordLimit !== undefined
                ? { recordLimit: input.recordLimit }
                : {}),
              ...(input.webhookLimit !== undefined
                ? { webhookLimit: input.webhookLimit }
                : {}),
              updatedAt: new Date(),
            })
            .where(eq(workspaces.id, id))
            .returning();
          if (!row) return null;
          const seats = await tx
            .select({ c: count() })
            .from(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, id),
                eq(workspaceMembers.status, "active"),
              ),
            );
          const recs = await tx
            .select({ c: count() })
            .from(records)
            .where(eq(records.workspaceId, id));
          const hooks = await tx
            .select({ c: count() })
            .from(webhookEndpoints)
            .where(eq(webhookEndpoints.workspaceId, id));
          const keys = await tx
            .select({ c: count() })
            .from(apiKeys)
            .where(and(eq(apiKeys.workspaceId, id), isNull(apiKeys.revokedAt)));
          return mapWsRow(row, {
            seats: seats[0]?.c ?? 0,
            records: recs[0]?.c ?? 0,
            webhooks: hooks[0]?.c ?? 0,
            apiKeys: keys[0]?.c ?? 0,
          });
        }),
      "Workspace slug already exists",
    );
  }

  async switchActiveSession(
    sessionId: string,
    workspaceId: string,
  ): Promise<Result<void, DbError>> {
    return dbTry(async () => {
      await withSystemDb(this.db, (tx) =>
        tx
          .update(session)
          .set({ activeWorkspaceId: workspaceId })
          .where(eq(session.id, sessionId)),
      );
    });
  }
}

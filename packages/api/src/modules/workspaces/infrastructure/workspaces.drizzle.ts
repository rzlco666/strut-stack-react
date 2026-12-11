import type {
  CreateWorkspaceInput,
  Result,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";
import { buildTenantSystemRoles } from "@strut/core";
import type { StrutDb, StrutTx } from "@strut/db";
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
import { DEFAULT_APP_SETTINGS } from "@strut/db/workspace-bootstrap";
import { eq, inArray, isNull, sql } from "drizzle-orm";
import { invalidateAuthUserCacheForWorkspace } from "../../../lib/auth-user-cache";
import type { DbError } from "../../../lib/domain-error";
import { composeWhere, optionalInArray } from "../../../lib/sql-helpers";
import { systemDbRead } from "../../../lib/tenant-write";
import type { WorkspacesRepository } from "../domain/workspaces.port";

type WorkspaceUsage = {
  seats: number;
  records: number;
  webhooks: number;
  apiKeys: number;
};

function emptyWorkspaceUsage(): WorkspaceUsage {
  return { seats: 0, records: 0, webhooks: 0, apiKeys: 0 };
}

async function loadWorkspaceUsageMaps(
  tx: StrutTx,
  workspaceIds?: string[],
): Promise<Map<string, WorkspaceUsage>> {
  const seatWhere = composeWhere(
    eq(workspaceMembers.status, "active"),
    optionalInArray(workspaceMembers.workspaceId, workspaceIds),
  );
  const recWhere = optionalInArray(records.workspaceId, workspaceIds);
  const whWhere = optionalInArray(webhookEndpoints.workspaceId, workspaceIds);
  const keyWhere = composeWhere(
    isNull(apiKeys.revokedAt),
    optionalInArray(apiKeys.workspaceId, workspaceIds),
  );

  const usageRows = await tx.execute(sql`
    select workspace_id as ws, metric, c from (
      select ${workspaceMembers.workspaceId} as workspace_id, 'seats' as metric, count(*)::int as c
      from ${workspaceMembers}
      where ${seatWhere}
      group by 1
      union all
      select ${records.workspaceId}, 'records', count(*)::int
      from ${records}
      ${recWhere ? sql`where ${recWhere}` : sql``}
      group by 1
      union all
      select ${webhookEndpoints.workspaceId}, 'webhooks', count(*)::int
      from ${webhookEndpoints}
      ${whWhere ? sql`where ${whWhere}` : sql``}
      group by 1
      union all
      select ${apiKeys.workspaceId}, 'api_keys', count(*)::int
      from ${apiKeys}
      where ${keyWhere}
      group by 1
    ) usage_agg
  `);

  const out = new Map<string, WorkspaceUsage>();
  const metricField = {
    seats: "seats",
    records: "records",
    webhooks: "webhooks",
    api_keys: "apiKeys",
  } as const;
  for (const row of usageRows.rows) {
    const ws = String(row.ws);
    const metric = String(row.metric);
    const field = metricField[metric as keyof typeof metricField];
    if (!field) continue;
    const entry = out.get(ws) ?? emptyWorkspaceUsage();
    entry[field] = Number(row.c);
    out.set(ws, entry);
  }
  return out;
}

function mapWorkspaceRow(
  r: typeof workspaces.$inferSelect,
  usage: WorkspaceUsage,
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
    return systemDbRead(this.db, async (tx) => {
      if (workspaceIds && workspaceIds.length === 0) return [];
      const wsRows = workspaceIds
        ? await tx
            .select()
            .from(workspaces)
            .where(inArray(workspaces.id, workspaceIds))
        : await tx.select().from(workspaces);
      const usageMap = await loadWorkspaceUsageMaps(tx, workspaceIds);
      return wsRows.map((r) =>
        mapWorkspaceRow(r, usageMap.get(r.id) ?? emptyWorkspaceUsage()),
      );
    });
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
    return systemDbRead(
      this.db,
      async (tx) => {
        const wsId = `ws_${crypto.randomUUID().slice(0, 8)}`;
        const [row] = await tx
          .insert(workspaces)
          .values({
            id: wsId,
            slug: input.slug,
            name: input.name,
            plan: input.plan,
            domain: input.domain.trim(),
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
        await tx.insert(roles).values(
          sysRoles.map((r) => ({
            id: r.id,
            workspaceId: wsId,
            slug: r.slug,
            name: r.name,
            description: r.description,
            isSystem: r.isSystem,
          })),
        );
        await tx.insert(rolePermissions).values(
          sysRoles.flatMap((r) =>
            r.permissions.map((permissionCode) => ({
              workspaceId: wsId,
              roleId: r.id,
              permissionCode,
            })),
          ),
        );

        const memberRole = sysRoles.find((r) => r.slug === "member");
        const adminRole = sysRoles.find((r) => r.slug === "tenant_admin");

        await tx.insert(appSettings).values({
          id: wsId,
          appName: input.name,
          tagline: DEFAULT_APP_SETTINGS.tagline,
          supportEmail: DEFAULT_APP_SETTINGS.supportEmail,
          glassIntensity: DEFAULT_APP_SETTINGS.glassIntensity,
          allowPublicSignUp: DEFAULT_APP_SETTINGS.allowPublicSignUp,
          defaultSignupRoleId: memberRole?.id ?? "",
          minPasswordLength: DEFAULT_APP_SETTINGS.minPasswordLength,
          sessionTtlHours: DEFAULT_APP_SETTINGS.sessionTtlHours,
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

        return mapWorkspaceRow(row, {
          ...emptyWorkspaceUsage(),
          seats: 1,
        });
      },
      "Workspace slug already exists",
    );
  }

  private buildUpdateSet(input: UpdateWorkspaceInput) {
    const patch: Partial<typeof workspaces.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) patch.name = input.name;
    if (input.slug !== undefined) patch.slug = input.slug;
    if (input.plan !== undefined) patch.plan = input.plan;
    if (input.domain !== undefined) patch.domain = input.domain;
    if (input.region !== undefined) patch.region = input.region;
    if (input.status !== undefined) patch.status = input.status;
    if (input.seatLimit !== undefined) patch.seatLimit = input.seatLimit;
    if (input.recordLimit !== undefined) patch.recordLimit = input.recordLimit;
    if (input.webhookLimit !== undefined) {
      patch.webhookLimit = input.webhookLimit;
    }
    return patch;
  }

  async update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DbError>> {
    return systemDbRead(
      this.db,
      async (tx) => {
        const [row] = await tx
          .update(workspaces)
          .set(this.buildUpdateSet(input))
          .where(eq(workspaces.id, id))
          .returning();
        if (!row) return null;
        const usageMap = await loadWorkspaceUsageMaps(tx, [id]);
        return mapWorkspaceRow(row, usageMap.get(id) ?? emptyWorkspaceUsage());
      },
      "Workspace slug already exists",
    );
  }

  async switchActiveSession(
    sessionId: string,
    workspaceId: string,
  ): Promise<Result<void, DbError>> {
    return systemDbRead(this.db, async (tx) => {
      await tx
        .update(session)
        .set({ activeWorkspaceId: workspaceId })
        .where(eq(session.id, sessionId));
    });
  }

  async bumpAuthzVersion(workspaceId: string): Promise<Result<void, DbError>> {
    invalidateAuthUserCacheForWorkspace(workspaceId);
    return systemDbRead(this.db, async (tx) => {
      await tx
        .update(workspaces)
        .set({
          authzVersion: sql`${workspaces.authzVersion} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(workspaces.id, workspaceId));
    });
  }
}

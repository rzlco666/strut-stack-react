import {
  type CreateWorkspaceInput,
  ok,
  type Result,
  type UpdateWorkspaceInput,
  type WorkspaceItem,
} from "@strut/core";
import { buildTenantSystemRoles, SEED_SETTINGS } from "@strut/db/seed-data";
import type { DbError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { WorkspacesRepository } from "../domain/workspaces.port";

export class MemoryWorkspacesRepository implements WorkspacesRepository {
  constructor(private readonly store: MemoryStore) {}

  private withUsage(
    ws: Omit<
      WorkspaceItem,
      "usedSeats" | "usedRecords" | "usedWebhooks" | "usedApiKeys"
    >,
  ): WorkspaceItem {
    return {
      ...ws,
      usedSeats: this.store.workspaceMembers.filter(
        (m) => m.workspaceId === ws.id && m.status === "active",
      ).length,
      usedRecords: this.store.records.filter((r) => r.workspaceId === ws.id)
        .length,
      usedWebhooks: this.store.webhooks.filter((w) => w.workspaceId === ws.id)
        .length,
      usedApiKeys: this.store.apiKeys.filter(
        (k) => k.workspaceId === ws.id && !k.revokedAt,
      ).length,
    };
  }

  async list(
    workspaceIds?: string[],
  ): Promise<Result<WorkspaceItem[], DbError>> {
    const allowed = workspaceIds ? new Set(workspaceIds) : null;
    const rows = allowed
      ? this.store.workspaces.filter((w) => allowed.has(w.id))
      : this.store.workspaces;
    return ok(rows.map((w) => this.withUsage(w)));
  }

  async findById(id: string): Promise<Result<WorkspaceItem | null, DbError>> {
    const found = this.store.workspaces.find((w) => w.id === id);
    return ok(found ? this.withUsage(found) : null);
  }

  async create(
    input: CreateWorkspaceInput,
    creatorUserId: string,
  ): Promise<Result<WorkspaceItem, DbError>> {
    const now = new Date().toISOString();
    const wsId = `ws_${crypto.randomUUID().slice(0, 8)}`;
    const ws: Omit<
      WorkspaceItem,
      "usedSeats" | "usedRecords" | "usedWebhooks" | "usedApiKeys"
    > = {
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
      createdAt: now,
      updatedAt: now,
    };
    this.store.workspaces.push(ws);

    const sysRoles = buildTenantSystemRoles(wsId);
    for (const r of sysRoles) {
      this.store.roles.push({
        id: r.id,
        workspaceId: r.workspaceId,
        slug: r.slug,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        permissions: [...r.permissions],
      });
    }
    const memberRole = sysRoles.find((r) => r.slug === "member");
    const adminRole = sysRoles.find((r) => r.slug === "tenant_admin");
    this.store.settingsByWorkspace.set(wsId, {
      ...SEED_SETTINGS,
      appName: input.name,
      allowPublicSignUp: false,
      defaultSignupRoleId: memberRole?.id ?? "",
      updatedAt: now,
    });
    this.store.workspaceMembers.push({
      workspaceId: wsId,
      userId: creatorUserId,
      status: "active",
      joinedAt: now,
    });
    if (adminRole) {
      this.store.userRoles.set(
        `${wsId}:${creatorUserId}`,
        new Set([adminRole.id]),
      );
    }
    return ok(this.withUsage(ws));
  }

  async update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DbError>> {
    const idx = this.store.workspaces.findIndex((w) => w.id === id);
    if (idx === -1) return ok(null);
    const cur = this.store.workspaces[idx];
    if (!cur) return ok(null);
    const next = {
      ...cur,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.plan !== undefined ? { plan: input.plan } : {}),
      ...(input.domain !== undefined ? { domain: input.domain } : {}),
      ...(input.region !== undefined ? { region: input.region } : {}),
      ...(input.seatLimit !== undefined ? { seatLimit: input.seatLimit } : {}),
      ...(input.recordLimit !== undefined
        ? { recordLimit: input.recordLimit }
        : {}),
      ...(input.webhookLimit !== undefined
        ? { webhookLimit: input.webhookLimit }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.store.workspaces[idx] = next;
    return ok(this.withUsage(next));
  }

  async switchActiveSession(
    sessionId: string,
    workspaceId: string,
  ): Promise<Result<void, DbError>> {
    const sess = this.store.sessions.find((s) => s.id === sessionId);
    if (sess) sess.activeWorkspaceId = workspaceId;
    return ok(undefined);
  }
}

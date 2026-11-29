import {
  type CreateWorkspaceInput,
  err,
  ok,
  type Result,
  type UpdateWorkspaceInput,
  type WorkspaceItem,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { WorkspacesRepository } from "../domain/workspaces.port";

export class MemoryWorkspacesRepository implements WorkspacesRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(): Promise<Result<WorkspaceItem[], DomainError>> {
    return ok(
      this.store.workspaces.map((w) => ({
        ...w,
        usedSeats: this.store.users.length,
        usedRecords: this.store.records.filter(
          (r) => r.workspaceId === w.id || w.id === "ws_core",
        ).length,
        usedWebhooks: this.store.webhooks.filter(
          (wh) => wh.workspaceId === w.id,
        ).length,
        usedApiKeys: this.store.apiKeys.length,
      })),
    );
  }

  async create(
    input: CreateWorkspaceInput,
  ): Promise<Result<WorkspaceItem, DomainError>> {
    if (this.store.workspaces.some((w) => w.slug === input.slug)) {
      return err({
        type: "CONFLICT",
        message: "Workspace slug already exists",
      });
    }
    const now = new Date().toISOString();
    const created = {
      id: `ws_${crypto.randomUUID().slice(0, 8)}`,
      ...input,
      domainVerified: false,
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };
    this.store.workspaces.push(created);
    return ok({
      ...created,
      usedSeats: 1,
      usedRecords: 0,
      usedWebhooks: 0,
      usedApiKeys: 0,
    });
  }

  async update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DomainError>> {
    const idx = this.store.workspaces.findIndex((w) => w.id === id);
    const current = idx >= 0 ? this.store.workspaces[idx] : undefined;
    if (!current) return ok(null);
    const updated = {
      ...current,
      name: input.name ?? current.name,
      slug: input.slug ?? current.slug,
      plan: input.plan ?? current.plan,
      domain: input.domain ?? current.domain,
      region: input.region ?? current.region,
      seatLimit: input.seatLimit ?? current.seatLimit,
      recordLimit: input.recordLimit ?? current.recordLimit,
      webhookLimit: input.webhookLimit ?? current.webhookLimit,
      updatedAt: new Date().toISOString(),
    };
    this.store.workspaces[idx] = updated;
    return ok({
      ...updated,
      usedSeats: this.store.users.length,
      usedRecords: 0,
      usedWebhooks: this.store.webhooks.filter((wh) => wh.workspaceId === id)
        .length,
      usedApiKeys: this.store.apiKeys.length,
    });
  }
}

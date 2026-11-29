import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import type { MemoryStore } from "../../../shared/memory-store";
import type { WorkspacesRepository } from "../domain/workspaces.port";

export class MemoryWorkspacesRepository implements WorkspacesRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(): Promise<WorkspaceItem[]> {
    return this.store.workspaces.map((w) => ({
      ...w,
      usedSeats: this.store.users.length,
      usedRecords: this.store.records.filter(
        (r) => r.workspaceId === w.id || w.id === "ws_core",
      ).length,
      usedWebhooks: this.store.webhooks.filter((wh) => wh.workspaceId === w.id)
        .length,
      usedApiKeys: this.store.apiKeys.length,
    }));
  }

  async create(input: CreateWorkspaceInput): Promise<WorkspaceItem> {
    if (this.store.workspaces.some((w) => w.slug === input.slug)) {
      throw new AppError("CONFLICT", "Workspace slug already exists", 409);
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
    return {
      ...created,
      usedSeats: 1,
      usedRecords: 0,
      usedWebhooks: 0,
      usedApiKeys: 0,
    };
  }

  async update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceItem | null> {
    const idx = this.store.workspaces.findIndex((w) => w.id === id);
    const current = idx >= 0 ? this.store.workspaces[idx] : undefined;
    if (!current) return null;
    const updated = {
      ...current,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.store.workspaces[idx] = updated;
    return {
      ...updated,
      usedSeats: this.store.users.length,
      usedRecords: 0,
      usedWebhooks: this.store.webhooks.filter((wh) => wh.workspaceId === id)
        .length,
      usedApiKeys: this.store.apiKeys.length,
    };
  }
}

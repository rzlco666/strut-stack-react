import { type CreateGroupInput, ok, type UpdateGroupInput } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { GroupsRepository } from "../domain/groups.port";

export class MemoryGroupsRepository implements GroupsRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId: string) {
    return ok(
      this.store.groups
        .filter((g) => g.workspaceId === workspaceId)
        .map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description,
          memberIds: [...g.memberIds],
          roleIds: [...g.roleIds],
          createdAt: g.createdAt,
        })),
    );
  }

  async create(workspaceId: string, input: CreateGroupInput) {
    const g = {
      id: `grp_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      name: input.name,
      description: input.description ?? null,
      memberIds: [] as string[],
      roleIds: [] as string[],
      createdAt: new Date().toISOString(),
    };
    this.store.groups.push(g);
    return ok({
      id: g.id,
      name: g.name,
      description: g.description,
      memberIds: [],
      roleIds: [],
      createdAt: g.createdAt,
    });
  }

  async update(workspaceId: string, id: string, input: UpdateGroupInput) {
    const g = this.store.groups.find(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (!g) return ok(null);
    if (input.name !== undefined) g.name = input.name;
    if (input.description !== undefined) g.description = input.description;
    return ok({
      id: g.id,
      name: g.name,
      description: g.description,
      memberIds: [...g.memberIds],
      roleIds: [...g.roleIds],
      createdAt: g.createdAt,
    });
  }

  async remove(workspaceId: string, id: string) {
    const idx = this.store.groups.findIndex(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (idx === -1) return ok(false);
    this.store.groups.splice(idx, 1);
    return ok(true);
  }

  async setMembers(workspaceId: string, id: string, userIds: string[]) {
    const g = this.store.groups.find(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (!g) return ok(null);
    const allowed = new Set(
      this.store.workspaceMembers
        .filter((m) => m.workspaceId === workspaceId)
        .map((m) => m.userId),
    );
    g.memberIds = Array.from(
      new Set(userIds.filter((uid) => allowed.has(uid))),
    );
    return ok({
      id: g.id,
      name: g.name,
      description: g.description,
      memberIds: [...g.memberIds],
      roleIds: [...g.roleIds],
      createdAt: g.createdAt,
    });
  }

  async setRoles(workspaceId: string, id: string, roleIds: string[]) {
    const g = this.store.groups.find(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (!g) return ok(null);
    const allowed = new Set(
      this.store.roles
        .filter((r) => r.workspaceId === workspaceId)
        .map((r) => r.id),
    );
    g.roleIds = Array.from(new Set(roleIds.filter((rid) => allowed.has(rid))));
    return ok({
      id: g.id,
      name: g.name,
      description: g.description,
      memberIds: [...g.memberIds],
      roleIds: [...g.roleIds],
      createdAt: g.createdAt,
    });
  }
}

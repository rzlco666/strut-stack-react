import {
  type CreateRoleInput,
  ok,
  type RoleDto,
  type UpdateRoleInput,
} from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { RbacRepository } from "../domain/rbac.port";

function toDto(r: MemoryStore["roles"][number]): RoleDto {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    permissions: [...r.permissions],
  };
}

export class MemoryRbacRepository implements RbacRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId: string) {
    return ok({
      roles: this.store.roles
        .filter((r) => r.workspaceId === workspaceId)
        .map(toDto),
      permissions: this.store.permissions.map((p) => ({ ...p })),
    });
  }

  async findRole(workspaceId: string, id: string) {
    const r = this.store.roles.find(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    return ok(r ? toDto(r) : null);
  }

  async getUserEffectiveRoleIds(workspaceId: string, userId: string) {
    const direct =
      this.store.userRoles.get(`${workspaceId}:${userId}`) ?? new Set<string>();
    const viaGroups = this.store.groups
      .filter(
        (g) => g.workspaceId === workspaceId && g.memberIds.includes(userId),
      )
      .flatMap((g) => g.roleIds);
    return ok(Array.from(new Set([...direct, ...viaGroups])));
  }

  async createRole(workspaceId: string, input: CreateRoleInput) {
    const r = {
      id: `role_${crypto.randomUUID().slice(0, 8)}`,
      workspaceId,
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      isSystem: false,
      permissions: [...input.permissions],
    };
    this.store.roles.push(r);
    return ok(toDto(r));
  }

  async updateRole(workspaceId: string, id: string, input: UpdateRoleInput) {
    const r = this.store.roles.find(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (!r) return ok(null);
    if (input.name !== undefined) r.name = input.name;
    if (input.description !== undefined) r.description = input.description;
    return ok(toDto(r));
  }

  async updateRolePermissions(
    workspaceId: string,
    id: string,
    perms: string[],
  ) {
    const r = this.store.roles.find(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (!r) return ok(null);
    r.permissions = Array.from(new Set(perms));
    return ok(toDto(r));
  }

  async deleteRole(workspaceId: string, id: string) {
    const idx = this.store.roles.findIndex(
      (x) => x.workspaceId === workspaceId && x.id === id,
    );
    if (idx === -1) return ok(false);
    this.store.roles.splice(idx, 1);
    for (const [k, set] of this.store.userRoles) {
      if (k.startsWith(`${workspaceId}:`)) set.delete(id);
    }
    for (const g of this.store.groups) {
      if (g.workspaceId === workspaceId) {
        g.roleIds = g.roleIds.filter((rid) => rid !== id);
      }
    }
    return ok(true);
  }
}

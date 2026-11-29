import { type CreateRoleInput, err, ok } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { RbacRepository } from "../domain/rbac.port";

export class MemoryRbacRepository implements RbacRepository {
  constructor(private readonly store: MemoryStore) {}

  async list() {
    return ok({
      roles: this.store.roles.map((r) => ({
        ...r,
        permissions: [...r.permissions],
      })),
      permissions: [...this.store.permissions],
    });
  }

  async findRole(id: string) {
    const r = this.store.roles.find((x) => x.id === id);
    return ok(r ? { ...r, permissions: [...r.permissions] } : null);
  }

  async getUserEffectiveRoleIds(userId: string) {
    const direct = this.store.userRoles.get(userId) ?? new Set<string>();
    const groupRoles = this.store.groups
      .filter((g) => g.memberIds.includes(userId))
      .flatMap((g) => g.roleIds);
    return ok(Array.from(new Set([...direct, ...groupRoles])));
  }

  async createRole(input: CreateRoleInput) {
    if (this.store.roles.some((r) => r.slug === input.slug)) {
      return err({
        type: "UNIQUE_VIOLATION",
        message: "Role slug already exists",
      } as const);
    }
    const role = {
      id: `role_${crypto.randomUUID().slice(0, 8)}`,
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      isSystem: false,
      permissions: Array.from(new Set(input.permissions)),
    };
    this.store.roles.push(role);
    return ok(role);
  }

  async updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ) {
    const r = this.store.roles.find((x) => x.id === id);
    if (!r) return ok(null);
    if (input.name) r.name = input.name;
    if (input.description !== undefined)
      r.description = input.description ?? null;
    return ok({ ...r, permissions: [...r.permissions] });
  }

  async updateRolePermissions(id: string, permissions: string[]) {
    const r = this.store.roles.find((x) => x.id === id);
    if (!r) return ok(null);
    r.permissions = Array.from(new Set(permissions));
    return ok({ ...r, permissions: [...r.permissions] });
  }

  async deleteRole(id: string) {
    const before = this.store.roles.length;
    this.store.roles = this.store.roles.filter((r) => r.id !== id);
    return ok(this.store.roles.length < before);
  }
}

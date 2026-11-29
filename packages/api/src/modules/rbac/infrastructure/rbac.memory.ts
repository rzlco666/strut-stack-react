import type { CreateRoleInput, PermissionDto, RoleDto } from "@strut/core";
import { AppError } from "../../../lib/errors";
import type { MemoryStore } from "../../../shared/memory-store";

export interface RbacRepository {
  list(): Promise<{ roles: RoleDto[]; permissions: PermissionDto[] }>;
  findRole(id: string): Promise<RoleDto | null>;
  createRole(input: CreateRoleInput): Promise<RoleDto>;
  updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ): Promise<RoleDto | null>;
  updateRolePermissions(
    id: string,
    permissions: string[],
  ): Promise<RoleDto | null>;
  deleteRole(id: string): Promise<boolean>;
}

export class MemoryRbacRepository implements RbacRepository {
  constructor(private readonly store: MemoryStore) {}

  async list() {
    return {
      roles: this.store.roles.map((r) => ({
        ...r,
        permissions: [...r.permissions],
      })),
      permissions: [...this.store.permissions],
    };
  }

  async findRole(id: string) {
    const r = this.store.roles.find((x) => x.id === id);
    return r ? { ...r, permissions: [...r.permissions] } : null;
  }

  async getUserEffectiveRoleIds(userId: string): Promise<string[]> {
    const direct = this.store.userRoles.get(userId) ?? new Set<string>();
    const groupRoles = this.store.groups
      .filter((g) => g.memberIds.includes(userId))
      .flatMap((g) => g.roleIds);
    return Array.from(new Set([...direct, ...groupRoles]));
  }

  async createRole(input: CreateRoleInput): Promise<RoleDto> {
    if (this.store.roles.some((r) => r.slug === input.slug)) {
      throw new AppError("CONFLICT", "Role slug already exists", 409);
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
    return role;
  }

  async updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ) {
    const r = this.store.roles.find((x) => x.id === id);
    if (!r) return null;
    if (input.name) r.name = input.name;
    if (input.description !== undefined)
      r.description = input.description ?? null;
    return { ...r, permissions: [...r.permissions] };
  }

  async updateRolePermissions(id: string, permissions: string[]) {
    const r = this.store.roles.find((x) => x.id === id);
    if (!r) return null;
    r.permissions = Array.from(new Set(permissions));
    return { ...r, permissions: [...r.permissions] };
  }

  async deleteRole(id: string) {
    const before = this.store.roles.length;
    this.store.roles = this.store.roles.filter((r) => r.id !== id);
    return this.store.roles.length < before;
  }
}

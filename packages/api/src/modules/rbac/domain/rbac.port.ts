import type { CreateRoleInput, PermissionDto, RoleDto } from "@strut/core";

export interface RbacRepository {
  list(): Promise<{ roles: RoleDto[]; permissions: PermissionDto[] }>;
  findRole(id: string): Promise<RoleDto | null>;
  getUserEffectiveRoleIds(userId: string): Promise<string[]>;
  createRole(input: CreateRoleInput): Promise<RoleDto>;
  updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ): Promise<RoleDto | null>;
  updateRolePermissions(id: string, perms: string[]): Promise<RoleDto | null>;
  deleteRole(id: string): Promise<boolean>;
}

import type {
  CreateRoleInput,
  PermissionDto,
  Result,
  RoleDto,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface RbacRepository {
  list(): Promise<
    Result<{ roles: RoleDto[]; permissions: PermissionDto[] }, DbError>
  >;
  findRole(id: string): Promise<Result<RoleDto | null, DbError>>;
  getUserEffectiveRoleIds(userId: string): Promise<Result<string[], DbError>>;
  createRole(input: CreateRoleInput): Promise<Result<RoleDto, DbError>>;
  updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ): Promise<Result<RoleDto | null, DbError>>;
  updateRolePermissions(
    id: string,
    perms: string[],
  ): Promise<Result<RoleDto | null, DbError>>;
  deleteRole(id: string): Promise<Result<boolean, DbError>>;
}

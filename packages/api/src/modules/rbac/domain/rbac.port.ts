import type {
  CreateRoleInput,
  PermissionDto,
  Result,
  RoleDto,
  UpdateRoleInput,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface RbacRepository {
  list(
    workspaceId: string,
  ): Promise<
    Result<{ roles: RoleDto[]; permissions: PermissionDto[] }, DbError>
  >;
  findRole(
    workspaceId: string,
    id: string,
  ): Promise<Result<RoleDto | null, DbError>>;
  getUserEffectiveRoleIds(
    workspaceId: string,
    userId: string,
  ): Promise<Result<string[], DbError>>;
  createRole(
    workspaceId: string,
    input: CreateRoleInput,
  ): Promise<Result<RoleDto, DbError>>;
  updateRole(
    workspaceId: string,
    id: string,
    input: UpdateRoleInput,
  ): Promise<Result<RoleDto | null, DbError>>;
  updateRolePermissions(
    workspaceId: string,
    id: string,
    perms: string[],
  ): Promise<Result<RoleDto | null, DbError>>;
  deleteRole(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>>;
}

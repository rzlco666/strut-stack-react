import type {
  CreateUserInput,
  Result,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface UsersRepository {
  list(
    workspaceId: string,
    query: UsersQuery,
  ): Promise<Result<{ items: UserSummary[]; total: number }, DbError>>;
  findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<UserSummary | null, DbError>>;
  findByEmailGlobal(
    email: string,
  ): Promise<Result<{ id: string } | null, DbError>>;
  countActiveSeats(workspaceId: string): Promise<Result<number, DbError>>;
  getSeatLimit(workspaceId: string): Promise<Result<number, DbError>>;
  countActiveTenantAdmins(
    workspaceId: string,
  ): Promise<Result<number, DbError>>;
  create(
    workspaceId: string,
    input: CreateUserInput,
  ): Promise<Result<UserSummary, DbError>>;
  addExistingMember(
    workspaceId: string,
    userId: string,
    roleIds: string[],
    groupIds: string[],
  ): Promise<Result<UserSummary | null, DbError>>;
  update(
    workspaceId: string,
    id: string,
    input: UpdateUserInput,
  ): Promise<Result<UserSummary | null, DbError>>;
  setStatus(
    workspaceId: string,
    id: string,
    status: UserStatus,
  ): Promise<Result<UserSummary | null, DbError>>;
  assignRoles(
    workspaceId: string,
    id: string,
    roleIds: string[],
  ): Promise<Result<UserSummary | null, DbError>>;
  assignGroups(
    workspaceId: string,
    id: string,
    groupIds: string[],
  ): Promise<Result<UserSummary | null, DbError>>;
  resetPassword(
    workspaceId: string,
    id: string,
    newPassword: string,
  ): Promise<Result<boolean, DbError>>;
  removeMembership(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>>;
}

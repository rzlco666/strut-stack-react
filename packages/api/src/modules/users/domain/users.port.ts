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
    query: UsersQuery,
  ): Promise<Result<{ items: UserSummary[]; total: number }, DbError>>;
  findById(id: string): Promise<Result<UserSummary | null, DbError>>;
  countActiveSuperAdmins(): Promise<Result<number, DbError>>;
  create(input: CreateUserInput): Promise<Result<UserSummary, DbError>>;
  update(
    id: string,
    input: UpdateUserInput,
  ): Promise<Result<UserSummary | null, DbError>>;
  setStatus(
    id: string,
    status: UserStatus,
  ): Promise<Result<UserSummary | null, DbError>>;
  assignRoles(
    id: string,
    roleIds: string[],
  ): Promise<Result<UserSummary | null, DbError>>;
  assignGroups(
    id: string,
    groupIds: string[],
  ): Promise<Result<UserSummary | null, DbError>>;
  resetPassword(
    id: string,
    newPassword: string,
  ): Promise<Result<boolean, DbError>>;
}

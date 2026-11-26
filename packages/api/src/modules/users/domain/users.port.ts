import type {
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "@strut/core";

export interface UsersRepository {
  list(query: UsersQuery): Promise<{ items: UserSummary[]; total: number }>;
  findById(id: string): Promise<UserSummary | null>;
  countActiveSuperAdmins(): Promise<number>;
  create(input: CreateUserInput): Promise<UserSummary>;
  update(id: string, input: UpdateUserInput): Promise<UserSummary | null>;
  setStatus(id: string, status: UserStatus): Promise<UserSummary | null>;
  assignRoles(id: string, roleIds: string[]): Promise<UserSummary | null>;
  assignGroups(id: string, groupIds: string[]): Promise<UserSummary | null>;
  resetPassword(id: string, newPassword: string): Promise<boolean>;
}

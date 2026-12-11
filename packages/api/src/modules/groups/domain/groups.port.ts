import type {
  CreateGroupInput,
  GroupDto,
  Result,
  UpdateGroupInput,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface GroupsRepository {
  list(workspaceId: string): Promise<Result<GroupDto[], DbError>>;
  findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<GroupDto | null, DbError>>;
  create(
    workspaceId: string,
    input: CreateGroupInput,
  ): Promise<Result<GroupDto, DbError>>;
  update(
    workspaceId: string,
    id: string,
    input: UpdateGroupInput,
  ): Promise<Result<GroupDto | null, DbError>>;
  remove(workspaceId: string, id: string): Promise<Result<boolean, DbError>>;
  setMembers(
    workspaceId: string,
    id: string,
    userIds: string[],
  ): Promise<Result<GroupDto | null, DbError>>;
  setRoles(
    workspaceId: string,
    id: string,
    roleIds: string[],
  ): Promise<Result<GroupDto | null, DbError>>;
}

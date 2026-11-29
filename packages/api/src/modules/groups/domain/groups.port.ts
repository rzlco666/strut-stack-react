import type {
  CreateGroupInput,
  GroupDto,
  Result,
  UpdateGroupInput,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface GroupsRepository {
  list(): Promise<Result<GroupDto[], DbError>>;
  create(input: CreateGroupInput): Promise<Result<GroupDto, DbError>>;
  update(
    id: string,
    input: UpdateGroupInput,
  ): Promise<Result<GroupDto | null, DbError>>;
  remove(id: string): Promise<Result<boolean, DbError>>;
  setMembers(
    id: string,
    userIds: string[],
  ): Promise<Result<GroupDto | null, DbError>>;
  setRoles(
    id: string,
    roleIds: string[],
  ): Promise<Result<GroupDto | null, DbError>>;
}

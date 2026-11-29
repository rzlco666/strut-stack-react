import type { CreateGroupInput, GroupDto } from "@strut/core";

export interface GroupsRepository {
  list(): Promise<GroupDto[]>;
  create(input: CreateGroupInput): Promise<GroupDto>;
  update(
    id: string,
    input: Partial<CreateGroupInput>,
  ): Promise<GroupDto | null>;
  remove(id: string): Promise<boolean>;
  setMembers(id: string, userIds: string[]): Promise<GroupDto | null>;
  setRoles(id: string, roleIds: string[]): Promise<GroupDto | null>;
}

import type { CreateGroupInput, GroupDto } from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";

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

export class MemoryGroupsRepository implements GroupsRepository {
  constructor(private readonly store: MemoryStore) {}
  async list(): Promise<GroupDto[]> {
    return this.store.groups.map((g) => ({ ...g }));
  }
  async create(input: CreateGroupInput): Promise<GroupDto> {
    const g: GroupDto = {
      id: `grp_${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      description: input.description ?? null,
      memberIds: [],
      roleIds: [],
      createdAt: new Date().toISOString(),
    };
    this.store.groups.push(g);
    return g;
  }
  async update(
    id: string,
    input: Partial<CreateGroupInput>,
  ): Promise<GroupDto | null> {
    const g = this.store.groups.find((x) => x.id === id);
    if (!g) return null;
    if (input.name) g.name = input.name;
    if (input.description !== undefined)
      g.description = input.description ?? null;
    return { ...g };
  }
  async remove(id: string): Promise<boolean> {
    const before = this.store.groups.length;
    this.store.groups = this.store.groups.filter((g) => g.id !== id);
    return this.store.groups.length < before;
  }
  async setMembers(id: string, userIds: string[]): Promise<GroupDto | null> {
    const g = this.store.groups.find((x) => x.id === id);
    if (!g) return null;
    g.memberIds = Array.from(new Set(userIds));
    return { ...g };
  }
  async setRoles(id: string, roleIds: string[]): Promise<GroupDto | null> {
    const g = this.store.groups.find((x) => x.id === id);
    if (!g) return null;
    g.roleIds = Array.from(new Set(roleIds));
    return { ...g };
  }
}

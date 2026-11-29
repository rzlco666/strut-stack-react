import {
  type CreateGroupInput,
  type GroupDto,
  ok,
  type UpdateGroupInput,
} from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { GroupsRepository } from "../domain/groups.port";

export class MemoryGroupsRepository implements GroupsRepository {
  constructor(private readonly store: MemoryStore) {}
  async list() {
    return ok(this.store.groups.map((g) => ({ ...g })));
  }
  async create(input: CreateGroupInput) {
    const g: GroupDto = {
      id: `grp_${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      description: input.description ?? null,
      memberIds: [],
      roleIds: [],
      createdAt: new Date().toISOString(),
    };
    this.store.groups.push(g);
    return ok(g);
  }
  async update(id: string, input: UpdateGroupInput) {
    const g = this.store.groups.find((x) => x.id === id);
    if (!g) return ok(null);
    if (input.name) g.name = input.name;
    if (input.description !== undefined)
      g.description = input.description ?? null;
    return ok({ ...g });
  }
  async remove(id: string) {
    const before = this.store.groups.length;
    this.store.groups = this.store.groups.filter((g) => g.id !== id);
    return ok(this.store.groups.length < before);
  }
  async setMembers(id: string, userIds: string[]) {
    const g = this.store.groups.find((x) => x.id === id);
    if (!g) return ok(null);
    g.memberIds = Array.from(new Set(userIds));
    return ok({ ...g });
  }
  async setRoles(id: string, roleIds: string[]) {
    const g = this.store.groups.find((x) => x.id === id);
    if (!g) return ok(null);
    g.roleIds = Array.from(new Set(roleIds));
    return ok({ ...g });
  }
}

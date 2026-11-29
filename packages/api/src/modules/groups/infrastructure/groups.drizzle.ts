import type { CreateGroupInput, GroupDto, UpdateGroupInput } from "@strut/core";
import type { StrutDb } from "@strut/db";
import { groupRoles, groups, userGroups } from "@strut/db/schema";
import { eq, inArray } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { GroupsRepository } from "../domain/groups.port";

export class DrizzleGroupsRepository implements GroupsRepository {
  constructor(private readonly db: StrutDb) {}

  private async hydrate(
    rows: (typeof groups.$inferSelect)[],
  ): Promise<GroupDto[]> {
    if (rows.length === 0) return [];
    const groupIds = rows.map((g) => g.id);
    const [members, gRoles] = await Promise.all([
      this.db
        .select()
        .from(userGroups)
        .where(inArray(userGroups.groupId, groupIds)),
      this.db
        .select()
        .from(groupRoles)
        .where(inArray(groupRoles.groupId, groupIds)),
    ]);
    return rows.map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      memberIds: members.filter((m) => m.groupId === g.id).map((m) => m.userId),
      roleIds: gRoles.filter((r) => r.groupId === g.id).map((r) => r.roleId),
      createdAt: g.createdAt.toISOString(),
    }));
  }

  list() {
    return dbTry(async () => {
      const rows = await this.db.select().from(groups).limit(200);
      return this.hydrate(rows);
    });
  }

  create(input: CreateGroupInput) {
    return dbTry(async () => {
      const id = `grp_${crypto.randomUUID().slice(0, 8)}`;
      const [row] = await this.db
        .insert(groups)
        .values({
          id,
          name: input.name,
          description: input.description ?? null,
        })
        .returning();
      if (!row) throw new Error("Failed to create group");
      const hydrated = await this.hydrate([row]);
      const dto = hydrated[0];
      if (!dto) throw new Error("Failed to hydrate group");
      return dto;
    }, "Group name already exists");
  }

  update(id: string, input: UpdateGroupInput) {
    return dbTry(async () => {
      const [row] = await this.db
        .update(groups)
        .set({ ...input })
        .where(eq(groups.id, id))
        .returning();
      if (!row) return null;
      return (await this.hydrate([row]))[0] ?? null;
    }, "Group name already exists");
  }

  remove(id: string) {
    return dbTry(async () => {
      const del = await this.db
        .delete(groups)
        .where(eq(groups.id, id))
        .returning({ id: groups.id });
      return del.length > 0;
    });
  }

  setMembers(id: string, userIds: string[]) {
    return dbTry(async () => {
      const uniqueIds = Array.from(new Set(userIds));
      const row = await this.db.transaction(async (tx) => {
        const [found] = await tx.select().from(groups).where(eq(groups.id, id));
        if (!found) return null;
        await tx.delete(userGroups).where(eq(userGroups.groupId, id));
        if (uniqueIds.length > 0) {
          await tx
            .insert(userGroups)
            .values(uniqueIds.map((userId) => ({ groupId: id, userId })));
        }
        return found;
      });
      if (!row) return null;
      return (await this.hydrate([row]))[0] ?? null;
    });
  }

  setRoles(id: string, roleIds: string[]) {
    return dbTry(async () => {
      const uniqueIds = Array.from(new Set(roleIds));
      const row = await this.db.transaction(async (tx) => {
        const [found] = await tx.select().from(groups).where(eq(groups.id, id));
        if (!found) return null;
        await tx.delete(groupRoles).where(eq(groupRoles.groupId, id));
        if (uniqueIds.length > 0) {
          await tx
            .insert(groupRoles)
            .values(uniqueIds.map((roleId) => ({ groupId: id, roleId })));
        }
        return found;
      });
      if (!row) return null;
      return (await this.hydrate([row]))[0] ?? null;
    });
  }
}

import type { CreateGroupInput, GroupDto, UpdateGroupInput } from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import {
  groupRoles,
  groups,
  userGroups,
  workspaceMembers,
} from "@strut/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import type { GroupsRepository } from "../domain/groups.port";

export class DrizzleGroupsRepository implements GroupsRepository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const gRows = await tx
          .select()
          .from(groups)
          .where(eq(groups.workspaceId, workspaceId))
          .orderBy(asc(groups.createdAt));
        const ugRows = await tx
          .select()
          .from(userGroups)
          .where(eq(userGroups.workspaceId, workspaceId));
        const grRows = await tx
          .select()
          .from(groupRoles)
          .where(eq(groupRoles.workspaceId, workspaceId));
        const memMap = new Map<string, string[]>();
        for (const ug of ugRows) {
          const arr = memMap.get(ug.groupId) ?? [];
          arr.push(ug.userId);
          memMap.set(ug.groupId, arr);
        }
        const roleMap = new Map<string, string[]>();
        for (const gr of grRows) {
          const arr = roleMap.get(gr.groupId) ?? [];
          arr.push(gr.roleId);
          roleMap.set(gr.groupId, arr);
        }
        return gRows.map((g) => ({
          id: g.id,
          name: g.name,
          description: g.description,
          memberIds: memMap.get(g.id) ?? [],
          roleIds: roleMap.get(g.id) ?? [],
          createdAt: g.createdAt.toISOString(),
        }));
      }),
    );
  }

  async create(workspaceId: string, input: CreateGroupInput) {
    const id = `grp_${crypto.randomUUID().slice(0, 8)}`;
    return dbTry(
      () =>
        withTenantDb(this.db, workspaceId, async (tx) => {
          const [g] = await tx
            .insert(groups)
            .values({
              id,
              workspaceId,
              name: input.name,
              description: input.description ?? null,
            })
            .returning();
          if (!g) throw new Error("Failed to create group");
          return {
            id: g.id,
            name: g.name,
            description: g.description,
            memberIds: [],
            roleIds: [],
            createdAt: g.createdAt.toISOString(),
          } satisfies GroupDto;
        }),
      "Group name already exists",
    );
  }

  async update(workspaceId: string, id: string, input: UpdateGroupInput) {
    return dbTry(
      () =>
        withTenantDb(this.db, workspaceId, async (tx) => {
          const [g] = await tx
            .update(groups)
            .set({
              ...(input.name !== undefined ? { name: input.name } : {}),
              ...(input.description !== undefined
                ? { description: input.description }
                : {}),
            })
            .where(and(eq(groups.workspaceId, workspaceId), eq(groups.id, id)))
            .returning();
          if (!g) return null;
          const ugs = await tx
            .select()
            .from(userGroups)
            .where(
              and(
                eq(userGroups.workspaceId, workspaceId),
                eq(userGroups.groupId, id),
              ),
            );
          const grs = await tx
            .select()
            .from(groupRoles)
            .where(
              and(
                eq(groupRoles.workspaceId, workspaceId),
                eq(groupRoles.groupId, id),
              ),
            );
          return {
            id: g.id,
            name: g.name,
            description: g.description,
            memberIds: ugs.map((x) => x.userId),
            roleIds: grs.map((x) => x.roleId),
            createdAt: g.createdAt.toISOString(),
          };
        }),
      "Group name already exists",
    );
  }

  async remove(workspaceId: string, id: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const res = await tx
          .delete(groups)
          .where(and(eq(groups.workspaceId, workspaceId), eq(groups.id, id)))
          .returning({ id: groups.id });
        return res.length > 0;
      }),
    );
  }

  async setMembers(workspaceId: string, id: string, userIds: string[]) {
    const unique = Array.from(new Set(userIds));
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const validRows =
          unique.length > 0
            ? await tx
                .select({ userId: workspaceMembers.userId })
                .from(workspaceMembers)
                .where(
                  and(
                    eq(workspaceMembers.workspaceId, workspaceId),
                    inArray(workspaceMembers.userId, unique),
                  ),
                )
            : [];
        const validUserIds = validRows.map((r) => r.userId);
        await tx
          .delete(userGroups)
          .where(
            and(
              eq(userGroups.workspaceId, workspaceId),
              eq(userGroups.groupId, id),
            ),
          );
        if (validUserIds.length > 0) {
          await tx.insert(userGroups).values(
            validUserIds.map((userId) => ({
              workspaceId,
              groupId: id,
              userId,
            })),
          );
        }
        const [g] = await tx
          .select()
          .from(groups)
          .where(and(eq(groups.workspaceId, workspaceId), eq(groups.id, id)));
        if (!g) return null;
        const grs = await tx
          .select()
          .from(groupRoles)
          .where(
            and(
              eq(groupRoles.workspaceId, workspaceId),
              eq(groupRoles.groupId, id),
            ),
          );
        return {
          id: g.id,
          name: g.name,
          description: g.description,
          memberIds: validUserIds,
          roleIds: grs.map((x) => x.roleId),
          createdAt: g.createdAt.toISOString(),
        };
      }),
    );
  }

  async setRoles(workspaceId: string, id: string, roleIds: string[]) {
    const unique = Array.from(new Set(roleIds));
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        await tx
          .delete(groupRoles)
          .where(
            and(
              eq(groupRoles.workspaceId, workspaceId),
              eq(groupRoles.groupId, id),
            ),
          );
        if (unique.length > 0) {
          await tx
            .insert(groupRoles)
            .values(
              unique.map((roleId) => ({ workspaceId, groupId: id, roleId })),
            );
        }
        const [g] = await tx
          .select()
          .from(groups)
          .where(and(eq(groups.workspaceId, workspaceId), eq(groups.id, id)));
        if (!g) return null;
        const ugs = await tx
          .select()
          .from(userGroups)
          .where(
            and(
              eq(userGroups.workspaceId, workspaceId),
              eq(userGroups.groupId, id),
            ),
          );
        return {
          id: g.id,
          name: g.name,
          description: g.description,
          memberIds: ugs.map((x) => x.userId),
          roleIds: unique,
          createdAt: g.createdAt.toISOString(),
        };
      }),
    );
  }
}

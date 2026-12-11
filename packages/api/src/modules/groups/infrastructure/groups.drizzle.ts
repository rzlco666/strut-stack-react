import type { CreateGroupInput, GroupDto, UpdateGroupInput } from "@strut/core";
import type { StrutDb, StrutTx } from "@strut/db";
import {
  groupRoles,
  groups,
  userGroups,
  workspaceMembers,
} from "@strut/db/schema";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { rowsToMultimap, uniqueStrings } from "../../../lib/sql-helpers";
import { tenantDbRead } from "../../../lib/tenant-write";
import type { GroupsRepository } from "../domain/groups.port";

type GroupRow = typeof groups.$inferSelect;

function toGroupDto(
  g: GroupRow,
  memberIds: string[],
  roleIds: string[],
): GroupDto {
  return {
    id: g.id,
    name: g.name,
    description: g.description,
    memberIds,
    roleIds,
    createdAt: g.createdAt.toISOString(),
  };
}

async function groupMemberRoleIds(
  tx: StrutTx,
  workspaceId: string,
  groupId: string,
): Promise<{ memberIds: string[]; roleIds: string[] }> {
  const memberWhere = and(
    eq(userGroups.workspaceId, workspaceId),
    eq(userGroups.groupId, groupId),
  );
  const roleWhere = and(
    eq(groupRoles.workspaceId, workspaceId),
    eq(groupRoles.groupId, groupId),
  );
  const rel = await tx.execute(sql`
    select kind, ref_id from (
      select 'member'::text as kind, ${userGroups.userId} as ref_id
      from ${userGroups}
      where ${memberWhere}
      union all
      select 'role', ${groupRoles.roleId}
      from ${groupRoles}
      where ${roleWhere}
    ) group_rel
  `);
  const memberIds: string[] = [];
  const roleIds: string[] = [];
  for (const row of rel.rows) {
    const id = String(row.ref_id);
    if (String(row.kind) === "member") memberIds.push(id);
    else if (String(row.kind) === "role") roleIds.push(id);
  }
  return { memberIds, roleIds };
}

async function findGroupRow(
  tx: StrutTx,
  workspaceId: string,
  id: string,
): Promise<GroupRow | null> {
  const [g] = await tx
    .select()
    .from(groups)
    .where(and(eq(groups.workspaceId, workspaceId), eq(groups.id, id)));
  return g ?? null;
}

async function groupDtoForRow(
  tx: StrutTx,
  workspaceId: string,
  g: GroupRow,
): Promise<GroupDto> {
  const rel = await groupMemberRoleIds(tx, workspaceId, g.id);
  return toGroupDto(g, rel.memberIds, rel.roleIds);
}

async function groupDtoById(
  tx: StrutTx,
  workspaceId: string,
  id: string,
): Promise<GroupDto | null> {
  const g = await findGroupRow(tx, workspaceId, id);
  if (!g) return null;
  return groupDtoForRow(tx, workspaceId, g);
}

export class DrizzleGroupsRepository implements GroupsRepository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const gRows = await tx
        .select()
        .from(groups)
        .where(eq(groups.workspaceId, workspaceId))
        .orderBy(asc(groups.createdAt));
      if (gRows.length === 0) return [];
      const groupIds = gRows.map((g) => g.id);
      const ugRows = await tx
        .select()
        .from(userGroups)
        .where(
          and(
            eq(userGroups.workspaceId, workspaceId),
            inArray(userGroups.groupId, groupIds),
          ),
        );
      const grRows = await tx
        .select()
        .from(groupRoles)
        .where(
          and(
            eq(groupRoles.workspaceId, workspaceId),
            inArray(groupRoles.groupId, groupIds),
          ),
        );
      const memMap = rowsToMultimap(
        ugRows,
        (ug) => ug.groupId,
        (ug) => ug.userId,
      );
      const roleMap = rowsToMultimap(
        grRows,
        (gr) => gr.groupId,
        (gr) => gr.roleId,
      );
      return gRows.map((g) =>
        toGroupDto(g, memMap.get(g.id) ?? [], roleMap.get(g.id) ?? []),
      );
    });
  }

  async findById(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, (tx) =>
      groupDtoById(tx, workspaceId, id),
    );
  }

  async create(workspaceId: string, input: CreateGroupInput) {
    const id = `grp_${crypto.randomUUID().slice(0, 8)}`;
    return tenantDbRead(
      this.db,
      workspaceId,
      async (tx) => {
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
        return toGroupDto(g, [], []);
      },
      "Group name already exists",
    );
  }

  async update(workspaceId: string, id: string, input: UpdateGroupInput) {
    return tenantDbRead(
      this.db,
      workspaceId,
      async (tx) => {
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
        return groupDtoForRow(tx, workspaceId, g);
      },
      "Group name already exists",
    );
  }

  async remove(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const res = await tx
        .delete(groups)
        .where(and(eq(groups.workspaceId, workspaceId), eq(groups.id, id)))
        .returning({ id: groups.id });
      return res.length > 0;
    });
  }

  async setMembers(workspaceId: string, id: string, userIds: string[]) {
    const unique = uniqueStrings(userIds);
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
      return groupDtoById(tx, workspaceId, id);
    });
  }

  async setRoles(workspaceId: string, id: string, roleIds: string[]) {
    const unique = uniqueStrings(roleIds);
    return tenantDbRead(this.db, workspaceId, async (tx) => {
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
      return groupDtoById(tx, workspaceId, id);
    });
  }
}

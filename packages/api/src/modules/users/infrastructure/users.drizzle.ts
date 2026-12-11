import type {
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "@strut/core";
import type { StrutDb, StrutTx } from "@strut/db";
import {
  account,
  groups,
  roles,
  session,
  userGroups,
  userRoles,
  user as userTable,
  workspaceMembers,
} from "@strut/db/schema";
import { and, count, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import {
  ilikeContains,
  listPageOffset,
  mapPaginatedWindowRows,
  rowsToMultimap,
  uniqueStrings,
} from "../../../lib/sql-helpers";
import { countActiveTenantAdmins } from "../../../lib/tenant-admin-count";
import {
  assertSeatQuota,
  runTenantWrite,
  systemDbRead,
  tenantDbRead,
} from "../../../lib/tenant-write";
import type {
  TenantAdminCountSimulation,
  UsersRepository,
} from "../domain/users.port";

const hashPassword = (password: string) =>
  Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 });

function wsMember(workspaceId: string, userId: string) {
  return and(
    eq(workspaceMembers.workspaceId, workspaceId),
    eq(workspaceMembers.userId, userId),
  );
}

function userRoleLinks(workspaceId: string, userId: string) {
  return and(
    eq(userRoles.workspaceId, workspaceId),
    eq(userRoles.userId, userId),
  );
}

function userGroupLinks(workspaceId: string, userId: string) {
  return and(
    eq(userGroups.workspaceId, workspaceId),
    eq(userGroups.userId, userId),
  );
}

type LinkWriteMode = "replace" | "insert" | "ignore";

async function writeUserRoleLinks(
  tx: StrutTx,
  workspaceId: string,
  userId: string,
  roleIds: string[],
  mode: LinkWriteMode,
) {
  const unique = uniqueStrings(roleIds);
  if (mode === "replace") {
    await tx.delete(userRoles).where(userRoleLinks(workspaceId, userId));
  }
  if (unique.length === 0) return;
  const ins = tx
    .insert(userRoles)
    .values(unique.map((roleId) => ({ workspaceId, userId, roleId })));
  await (mode === "ignore" ? ins.onConflictDoNothing() : ins);
}

async function writeUserGroupLinks(
  tx: StrutTx,
  workspaceId: string,
  userId: string,
  groupIds: string[],
  mode: LinkWriteMode,
) {
  const unique = uniqueStrings(groupIds);
  if (mode === "replace") {
    await tx.delete(userGroups).where(userGroupLinks(workspaceId, userId));
  }
  if (unique.length === 0) return;
  const ins = tx
    .insert(userGroups)
    .values(unique.map((groupId) => ({ workspaceId, userId, groupId })));
  await (mode === "ignore" ? ins.onConflictDoNothing() : ins);
}

const memberUserSelect = {
  id: userTable.id,
  name: userTable.name,
  email: userTable.email,
  status: workspaceMembers.status,
  isPlatformAdmin: userTable.isPlatformAdmin,
  department: userTable.department,
  jobTitle: userTable.jobTitle,
  createdAt: userTable.createdAt,
} as const;

type MemberUserRow = {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  isPlatformAdmin: boolean;
  department: string | null;
  jobTitle: string | null;
  createdAt: Date;
};

async function fetchMemberUser(
  tx: StrutTx,
  workspaceId: string,
  userId: string,
): Promise<MemberUserRow | null> {
  const [row] = await tx
    .select(memberUserSelect)
    .from(workspaceMembers)
    .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
    .where(wsMember(workspaceId, userId));
  if (!row) {
    return null;
  }
  return { ...row, status: row.status as UserStatus };
}

async function hydrateMemberUsers(
  tx: StrutTx,
  workspaceId: string,
  rows: MemberUserRow[],
): Promise<UserSummary[]> {
  if (rows.length === 0) {
    return [];
  }
  const ids = rows.map((u) => u.id);
  const urWhere = and(
    eq(userRoles.workspaceId, workspaceId),
    inArray(userRoles.userId, ids),
  );
  const ugWhere = and(
    eq(userGroups.workspaceId, workspaceId),
    inArray(userGroups.userId, ids),
  );
  const relRows = await tx.execute(sql`
    select user_id, kind, id, slug, name from (
      select ${userRoles.userId} as user_id, 'role'::text as kind, ${roles.id} as id, ${roles.slug} as slug, ${roles.name} as name
      from ${userRoles}
      inner join ${roles} on ${eq(userRoles.roleId, roles.id)}
      where ${urWhere}
      union all
      select ${userGroups.userId}, 'group', ${groups.id}, null::text, ${groups.name}
      from ${userGroups}
      inner join ${groups} on ${eq(userGroups.groupId, groups.id)}
      where ${ugWhere}
    ) user_rel
  `);
  const roleRows: { userId: string; id: string; slug: string; name: string }[] =
    [];
  const groupRows: { userId: string; id: string; name: string }[] = [];
  for (const row of relRows.rows) {
    const userId = String(row.user_id);
    const kind = String(row.kind);
    if (kind === "role") {
      roleRows.push({
        userId,
        id: String(row.id),
        slug: String(row.slug ?? ""),
        name: String(row.name),
      });
    } else if (kind === "group") {
      groupRows.push({
        userId,
        id: String(row.id),
        name: String(row.name),
      });
    }
  }
  const rolesByUser = rowsToMultimap(
    roleRows,
    (r) => r.userId,
    (r) => ({ id: r.id, slug: r.slug, name: r.name }),
  );
  const groupsByUser = rowsToMultimap(
    groupRows,
    (g) => g.userId,
    (g) => ({ id: g.id, name: g.name }),
  );
  return rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    isPlatformAdmin: u.isPlatformAdmin,
    department: u.department,
    jobTitle: u.jobTitle,
    roles: rolesByUser.get(u.id) ?? [],
    groups: groupsByUser.get(u.id) ?? [],
    createdAt: u.createdAt.toISOString(),
  }));
}

async function revokeSessionsInWorkspace(
  tx: StrutTx,
  workspaceId: string,
  userId: string,
) {
  await tx
    .delete(session)
    .where(
      and(
        eq(session.userId, userId),
        eq(session.activeWorkspaceId, workspaceId),
      ),
    );
}

async function fetchHydratedMemberUser(
  tx: StrutTx,
  workspaceId: string,
  userId: string,
): Promise<UserSummary | null> {
  const row = await fetchMemberUser(tx, workspaceId, userId);
  if (!row) {
    return null;
  }
  return (await hydrateMemberUsers(tx, workspaceId, [row]))[0] ?? null;
}

export class DrizzleUsersRepository implements UsersRepository {
  constructor(private readonly db: StrutDb) {}

  async list(workspaceId: string, query: UsersQuery) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const conds: SQL[] = [eq(workspaceMembers.workspaceId, workspaceId)];
      if (query.status) conds.push(eq(workspaceMembers.status, query.status));
      if (query.search) {
        const sCond = ilikeContains(
          [userTable.name, userTable.email],
          query.search,
        );
        if (sCond) conds.push(sCond);
      }
      const where = and(...conds);
      const offset = listPageOffset(query.page, query.pageSize);
      const rows = await tx
        .select({
          ...memberUserSelect,
          total: sql<number>`count(*) over()::int`,
        })
        .from(workspaceMembers)
        .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
        .where(where)
        .orderBy(desc(userTable.createdAt), desc(userTable.id))
        .limit(query.pageSize)
        .offset(offset);
      const { total, items: pageRows } = await mapPaginatedWindowRows(
        rows,
        async () => {
          const [row] = await tx
            .select({ total: sql<number>`count(*)::int` })
            .from(workspaceMembers)
            .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
            .where(where);
          return row?.total;
        },
        (userRow) => ({
          ...userRow,
          status: userRow.status as UserStatus,
        }),
      );
      return {
        items: await hydrateMemberUsers(tx, workspaceId, pageRows),
        total,
      };
    });
  }

  async findById(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) =>
      fetchHydratedMemberUser(tx, workspaceId, id),
    );
  }

  async findByEmailGlobal(email: string) {
    return systemDbRead(this.db, async (tx) => {
      const [u] = await tx
        .select({ id: userTable.id })
        .from(userTable)
        .where(eq(userTable.email, email.trim().toLowerCase()));
      return u ?? null;
    });
  }

  async countMembershipsForUser(userId: string) {
    return systemDbRead(this.db, async (tx) => {
      const [row] = await tx
        .select({ c: count() })
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.userId, userId),
            eq(workspaceMembers.status, "active"),
          ),
        );
      return row?.c ?? 0;
    });
  }

  async countSimulatedActiveTenantAdmins(
    workspaceId: string,
    simulation?: TenantAdminCountSimulation,
  ) {
    return tenantDbRead(this.db, workspaceId, (tx) =>
      countActiveTenantAdmins(tx, workspaceId, simulation),
    );
  }

  async create(workspaceId: string, input: CreateUserInput) {
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const passwordHash = await hashPassword(input.password);
    return runTenantWrite(this.db, workspaceId, async (tx) => {
      await assertSeatQuota(tx, workspaceId, 1);
      await tx.insert(userTable).values({
        id,
        name: input.name,
        email: input.email.toLowerCase(),
        emailVerified: true,
        status: "active",
        isPlatformAdmin: false,
        department: input.department ?? null,
        jobTitle: input.jobTitle ?? null,
      });
      await tx.insert(account).values({
        id: `acc_${id}`,
        accountId: id,
        providerId: "credential",
        userId: id,
        password: passwordHash,
      });
      await tx.insert(workspaceMembers).values({
        workspaceId,
        userId: id,
        status: "active",
      });
      await writeUserRoleLinks(tx, workspaceId, id, input.roleIds, "insert");
      await writeUserGroupLinks(tx, workspaceId, id, input.groupIds, "insert");
      const hydrated = await fetchHydratedMemberUser(tx, workspaceId, id);
      if (!hydrated) throw new Error("Failed to hydrate user");
      return hydrated;
    });
  }

  async addExistingMember(
    workspaceId: string,
    userId: string,
    roleIds: string[],
    groupIds: string[],
  ) {
    return runTenantWrite(this.db, workspaceId, async (tx) => {
      const [existing] = await tx
        .select({ status: workspaceMembers.status })
        .from(workspaceMembers)
        .where(wsMember(workspaceId, userId));
      if (existing?.status !== "active") {
        await assertSeatQuota(tx, workspaceId, 1);
      }
      await tx
        .insert(workspaceMembers)
        .values({ workspaceId, userId, status: "active" })
        .onConflictDoNothing();
      await writeUserRoleLinks(tx, workspaceId, userId, roleIds, "ignore");
      await writeUserGroupLinks(tx, workspaceId, userId, groupIds, "ignore");
      return fetchHydratedMemberUser(tx, workspaceId, userId);
    });
  }

  async update(workspaceId: string, id: string, input: UpdateUserInput) {
    return tenantDbRead(
      this.db,
      workspaceId,
      async (tx) => {
        const [mem] = await tx
          .select()
          .from(workspaceMembers)
          .where(wsMember(workspaceId, id));
        if (!mem) return null;
        await tx
          .update(userTable)
          .set({
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.email !== undefined
              ? { email: input.email.toLowerCase() }
              : {}),
            ...(input.department !== undefined
              ? { department: input.department }
              : {}),
            ...(input.jobTitle !== undefined
              ? { jobTitle: input.jobTitle }
              : {}),
            updatedAt: new Date(),
          })
          .where(eq(userTable.id, id));
        return fetchHydratedMemberUser(tx, workspaceId, id);
      },
      "Email already exists",
    );
  }

  async setStatus(workspaceId: string, id: string, status: UserStatus) {
    return runTenantWrite(this.db, workspaceId, async (tx) => {
      const [before] = await tx
        .select({ status: workspaceMembers.status })
        .from(workspaceMembers)
        .where(wsMember(workspaceId, id));
      if (!before) return null;
      if (status === "active" && before.status !== "active") {
        await assertSeatQuota(tx, workspaceId, 1);
      }
      const [updated] = await tx
        .update(workspaceMembers)
        .set({ status })
        .where(wsMember(workspaceId, id))
        .returning();
      if (!updated) return null;
      if (status === "suspended") {
        await revokeSessionsInWorkspace(tx, workspaceId, id);
      }
      return fetchHydratedMemberUser(tx, workspaceId, id);
    });
  }

  async assignRoles(workspaceId: string, id: string, roleIds: string[]) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await writeUserRoleLinks(tx, workspaceId, id, roleIds, "replace");
      return fetchHydratedMemberUser(tx, workspaceId, id);
    });
  }

  async assignGroups(workspaceId: string, id: string, groupIds: string[]) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await writeUserGroupLinks(tx, workspaceId, id, groupIds, "replace");
      return fetchHydratedMemberUser(tx, workspaceId, id);
    });
  }

  async resetPassword(workspaceId: string, id: string, newPassword: string) {
    const hash = await hashPassword(newPassword);
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      const [mem] = await tx
        .select()
        .from(workspaceMembers)
        .where(wsMember(workspaceId, id));
      if (!mem) return false;
      const res = await tx
        .update(account)
        .set({ password: hash, updatedAt: new Date() })
        .where(
          and(eq(account.userId, id), eq(account.providerId, "credential")),
        )
        .returning({ id: account.id });
      if (res.length > 0) {
        await tx.delete(session).where(eq(session.userId, id));
      }
      return res.length > 0;
    });
  }

  async removeMembership(workspaceId: string, id: string) {
    return tenantDbRead(this.db, workspaceId, async (tx) => {
      await tx.delete(userRoles).where(userRoleLinks(workspaceId, id));
      await tx.delete(userGroups).where(userGroupLinks(workspaceId, id));
      const res = await tx
        .delete(workspaceMembers)
        .where(wsMember(workspaceId, id))
        .returning({ userId: workspaceMembers.userId });
      if (res.length > 0) {
        await revokeSessionsInWorkspace(tx, workspaceId, id);
      }
      return res.length > 0;
    });
  }
}

import type {
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "@strut/core";
import { type StrutDb, withSystemDb, withTenantDb } from "@strut/db";
import {
  account,
  groups,
  roles,
  session,
  userGroups,
  userRoles,
  user as userTable,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import {
  and,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  type SQL,
} from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import { escapeLike } from "../../../lib/sql-helpers";
import type { UsersRepository } from "../domain/users.port";

export class DrizzleUsersRepository implements UsersRepository {
  constructor(private readonly db: StrutDb) {}

  private async hydrateUsers(
    dbOrTx: Parameters<Parameters<typeof withTenantDb>[2]>[0],
    workspaceId: string,
    rows: {
      id: string;
      name: string;
      email: string;
      status: UserStatus;
      isPlatformAdmin: boolean;
      department: string | null;
      jobTitle: string | null;
      createdAt: Date;
    }[],
  ): Promise<UserSummary[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((u) => u.id);
    const urRows = await dbOrTx
      .select({
        userId: userRoles.userId,
        id: roles.id,
        slug: roles.slug,
        name: roles.name,
      })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(
        and(
          eq(userRoles.workspaceId, workspaceId),
          inArray(userRoles.userId, ids),
        ),
      );
    const ugRows = await dbOrTx
      .select({
        userId: userGroups.userId,
        id: groups.id,
        name: groups.name,
      })
      .from(userGroups)
      .innerJoin(groups, eq(userGroups.groupId, groups.id))
      .where(
        and(
          eq(userGroups.workspaceId, workspaceId),
          inArray(userGroups.userId, ids),
        ),
      );
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      status: u.status,
      isPlatformAdmin: u.isPlatformAdmin,
      department: u.department,
      jobTitle: u.jobTitle,
      roles: urRows
        .filter((r) => r.userId === u.id)
        .map(({ id, slug, name }) => ({ id, slug, name })),
      groups: ugRows
        .filter((g) => g.userId === u.id)
        .map(({ id, name }) => ({ id, name })),
      createdAt: u.createdAt.toISOString(),
    }));
  }

  async list(workspaceId: string, query: UsersQuery) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const conds: SQL[] = [eq(workspaceMembers.workspaceId, workspaceId)];
        if (query.status) conds.push(eq(workspaceMembers.status, query.status));
        if (query.search) {
          const pat = `%${escapeLike(query.search)}%`;
          const sCond = or(
            ilike(userTable.name, pat),
            ilike(userTable.email, pat),
          );
          if (sCond) conds.push(sCond);
        }
        const where = and(...conds);
        const offset = (query.page - 1) * query.pageSize;
        const rows = await tx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            status: workspaceMembers.status,
            isPlatformAdmin: userTable.isPlatformAdmin,
            department: userTable.department,
            jobTitle: userTable.jobTitle,
            createdAt: userTable.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(where)
          .orderBy(desc(userTable.createdAt))
          .limit(query.pageSize)
          .offset(offset);
        const totalRows = await tx
          .select({ value: count() })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(where);
        return {
          items: await this.hydrateUsers(tx, workspaceId, rows),
          total: totalRows[0]?.value ?? 0,
        };
      }),
    );
  }

  async findById(workspaceId: string, id: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [u] = await tx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            status: workspaceMembers.status,
            isPlatformAdmin: userTable.isPlatformAdmin,
            department: userTable.department,
            jobTitle: userTable.jobTitle,
            createdAt: userTable.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          );
        if (!u) return null;
        return (await this.hydrateUsers(tx, workspaceId, [u]))[0] ?? null;
      }),
    );
  }

  async findByEmailGlobal(email: string) {
    return dbTry(() =>
      withSystemDb(this.db, async (tx) => {
        const [u] = await tx
          .select({ id: userTable.id })
          .from(userTable)
          .where(eq(userTable.email, email.trim().toLowerCase()));
        return u ?? null;
      }),
    );
  }

  async countActiveSeats(workspaceId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [row] = await tx
          .select({ c: count() })
          .from(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.status, "active"),
            ),
          );
        return row?.c ?? 0;
      }),
    );
  }

  async getSeatLimit(workspaceId: string) {
    return dbTry(() =>
      withSystemDb(this.db, async (tx) => {
        const [row] = await tx
          .select({ seatLimit: workspaces.seatLimit })
          .from(workspaces)
          .where(eq(workspaces.id, workspaceId));
        return row?.seatLimit ?? 50;
      }),
    );
  }

  async countActiveTenantAdmins(workspaceId: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const rows = await tx
          .select({ userId: workspaceMembers.userId })
          .from(workspaceMembers)
          .innerJoin(
            userRoles,
            and(
              eq(userRoles.workspaceId, workspaceMembers.workspaceId),
              eq(userRoles.userId, workspaceMembers.userId),
            ),
          )
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.status, "active"),
              or(eq(roles.slug, "tenant_admin"), eq(roles.slug, "super_admin")),
            ),
          );
        return new Set(rows.map((r) => r.userId)).size;
      }),
    );
  }

  async create(workspaceId: string, input: CreateUserInput) {
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const passwordHash = await Bun.password.hash(input.password, {
      algorithm: "bcrypt",
      cost: 10,
    });
    const uniqueRoleIds = Array.from(new Set(input.roleIds));
    const uniqueGroupIds = Array.from(new Set(input.groupIds));
    return dbTry(
      () =>
        withTenantDb(this.db, workspaceId, async (tx) => {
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
          if (uniqueRoleIds.length > 0) {
            await tx.insert(userRoles).values(
              uniqueRoleIds.map((roleId) => ({
                workspaceId,
                userId: id,
                roleId,
              })),
            );
          }
          if (uniqueGroupIds.length > 0) {
            await tx.insert(userGroups).values(
              uniqueGroupIds.map((groupId) => ({
                workspaceId,
                userId: id,
                groupId,
              })),
            );
          }
          const [u] = await tx
            .select({
              id: userTable.id,
              name: userTable.name,
              email: userTable.email,
              status: workspaceMembers.status,
              isPlatformAdmin: userTable.isPlatformAdmin,
              department: userTable.department,
              jobTitle: userTable.jobTitle,
              createdAt: userTable.createdAt,
            })
            .from(workspaceMembers)
            .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
            .where(
              and(
                eq(workspaceMembers.workspaceId, workspaceId),
                eq(workspaceMembers.userId, id),
              ),
            );
          if (!u) throw new Error("Failed to create user");
          const hydrated = (await this.hydrateUsers(tx, workspaceId, [u]))[0];
          if (!hydrated) throw new Error("Failed to hydrate user");
          return hydrated;
        }),
      "Email already exists",
    );
  }

  async addExistingMember(
    workspaceId: string,
    userId: string,
    roleIds: string[],
    groupIds: string[],
  ) {
    const uniqueRoleIds = Array.from(new Set(roleIds));
    const uniqueGroupIds = Array.from(new Set(groupIds));
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        await tx
          .insert(workspaceMembers)
          .values({ workspaceId, userId, status: "active" })
          .onConflictDoNothing();
        if (uniqueRoleIds.length > 0) {
          await tx
            .insert(userRoles)
            .values(
              uniqueRoleIds.map((roleId) => ({
                workspaceId,
                userId,
                roleId,
              })),
            )
            .onConflictDoNothing();
        }
        if (uniqueGroupIds.length > 0) {
          await tx
            .insert(userGroups)
            .values(
              uniqueGroupIds.map((groupId) => ({
                workspaceId,
                userId,
                groupId,
              })),
            )
            .onConflictDoNothing();
        }
        const [u] = await tx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            status: workspaceMembers.status,
            isPlatformAdmin: userTable.isPlatformAdmin,
            department: userTable.department,
            jobTitle: userTable.jobTitle,
            createdAt: userTable.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, userId),
            ),
          );
        if (!u) return null;
        return (await this.hydrateUsers(tx, workspaceId, [u]))[0] ?? null;
      }),
    );
  }

  async update(workspaceId: string, id: string, input: UpdateUserInput) {
    return dbTry(
      () =>
        withTenantDb(this.db, workspaceId, async (tx) => {
          const [mem] = await tx
            .select()
            .from(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, workspaceId),
                eq(workspaceMembers.userId, id),
              ),
            );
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
          const [u] = await tx
            .select({
              id: userTable.id,
              name: userTable.name,
              email: userTable.email,
              status: workspaceMembers.status,
              isPlatformAdmin: userTable.isPlatformAdmin,
              department: userTable.department,
              jobTitle: userTable.jobTitle,
              createdAt: userTable.createdAt,
            })
            .from(workspaceMembers)
            .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
            .where(
              and(
                eq(workspaceMembers.workspaceId, workspaceId),
                eq(workspaceMembers.userId, id),
              ),
            );
          if (!u) return null;
          return (await this.hydrateUsers(tx, workspaceId, [u]))[0] ?? null;
        }),
      "Email already exists",
    );
  }

  async setStatus(workspaceId: string, id: string, status: UserStatus) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [updated] = await tx
          .update(workspaceMembers)
          .set({ status })
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          )
          .returning();
        if (!updated) return null;
        if (status === "suspended") {
          await tx
            .delete(session)
            .where(
              and(
                eq(session.userId, id),
                eq(session.activeWorkspaceId, workspaceId),
              ),
            );
        }
        const [u] = await tx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            status: workspaceMembers.status,
            isPlatformAdmin: userTable.isPlatformAdmin,
            department: userTable.department,
            jobTitle: userTable.jobTitle,
            createdAt: userTable.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          );
        if (!u) return null;
        return (await this.hydrateUsers(tx, workspaceId, [u]))[0] ?? null;
      }),
    );
  }

  async assignRoles(workspaceId: string, id: string, roleIds: string[]) {
    const unique = Array.from(new Set(roleIds));
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        await tx
          .delete(userRoles)
          .where(
            and(
              eq(userRoles.workspaceId, workspaceId),
              eq(userRoles.userId, id),
            ),
          );
        if (unique.length > 0) {
          await tx
            .insert(userRoles)
            .values(
              unique.map((roleId) => ({ workspaceId, userId: id, roleId })),
            );
        }
        const [u] = await tx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            status: workspaceMembers.status,
            isPlatformAdmin: userTable.isPlatformAdmin,
            department: userTable.department,
            jobTitle: userTable.jobTitle,
            createdAt: userTable.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          );
        if (!u) return null;
        return (await this.hydrateUsers(tx, workspaceId, [u]))[0] ?? null;
      }),
    );
  }

  async assignGroups(workspaceId: string, id: string, groupIds: string[]) {
    const unique = Array.from(new Set(groupIds));
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        await tx
          .delete(userGroups)
          .where(
            and(
              eq(userGroups.workspaceId, workspaceId),
              eq(userGroups.userId, id),
            ),
          );
        if (unique.length > 0) {
          await tx
            .insert(userGroups)
            .values(
              unique.map((groupId) => ({ workspaceId, userId: id, groupId })),
            );
        }
        const [u] = await tx
          .select({
            id: userTable.id,
            name: userTable.name,
            email: userTable.email,
            status: workspaceMembers.status,
            isPlatformAdmin: userTable.isPlatformAdmin,
            department: userTable.department,
            jobTitle: userTable.jobTitle,
            createdAt: userTable.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(userTable, eq(workspaceMembers.userId, userTable.id))
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          );
        if (!u) return null;
        return (await this.hydrateUsers(tx, workspaceId, [u]))[0] ?? null;
      }),
    );
  }

  async resetPassword(workspaceId: string, id: string, newPassword: string) {
    const hash = await Bun.password.hash(newPassword, {
      algorithm: "bcrypt",
      cost: 10,
    });
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        const [mem] = await tx
          .select()
          .from(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          );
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
      }),
    );
  }

  async removeMembership(workspaceId: string, id: string) {
    return dbTry(() =>
      withTenantDb(this.db, workspaceId, async (tx) => {
        await tx
          .delete(userRoles)
          .where(
            and(
              eq(userRoles.workspaceId, workspaceId),
              eq(userRoles.userId, id),
            ),
          );
        await tx
          .delete(userGroups)
          .where(
            and(
              eq(userGroups.workspaceId, workspaceId),
              eq(userGroups.userId, id),
            ),
          );
        const res = await tx
          .delete(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, workspaceId),
              eq(workspaceMembers.userId, id),
            ),
          )
          .returning({ userId: workspaceMembers.userId });
        if (res.length > 0) {
          await tx
            .delete(session)
            .where(
              and(
                eq(session.userId, id),
                eq(session.activeWorkspaceId, workspaceId),
              ),
            );
        }
        return res.length > 0;
      }),
    );
  }
}

import type {
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  account,
  groupRoles,
  groups,
  roles,
  session,
  userGroups,
  userRoles,
  user as userTable,
} from "@strut/db/schema";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { dbTry } from "../../../lib/domain-error";
import { escapeLike } from "../../../lib/sql-helpers";
import type { UsersRepository } from "../domain/users.port";

export class DrizzleUsersRepository implements UsersRepository {
  constructor(private readonly db: StrutDb) {}

  private async hydrate(
    rows: (typeof userTable.$inferSelect)[],
  ): Promise<UserSummary[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [uRoles, uGroups] = await Promise.all([
      this.db
        .select({
          userId: userRoles.userId,
          id: roles.id,
          slug: roles.slug,
          name: roles.name,
        })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(inArray(userRoles.userId, ids)),
      this.db
        .select({ userId: userGroups.userId, id: groups.id, name: groups.name })
        .from(userGroups)
        .innerJoin(groups, eq(userGroups.groupId, groups.id))
        .where(inArray(userGroups.userId, ids)),
    ]);
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      status: (u.status === "suspended" ? "suspended" : "active") as UserStatus,
      roles: uRoles
        .filter((r) => r.userId === u.id)
        .map(({ id, slug, name }) => ({ id, slug, name })),
      groups: uGroups
        .filter((g) => g.userId === u.id)
        .map(({ id, name }) => ({ id, name })),
      createdAt: u.createdAt.toISOString(),
    }));
  }

  private async loadById(id: string): Promise<UserSummary | null> {
    const rows = await this.db
      .select()
      .from(userTable)
      .where(eq(userTable.id, id));
    return (await this.hydrate(rows))[0] ?? null;
  }

  list(query: UsersQuery) {
    return dbTry(async () => {
      const conds = [];
      if (query.status) conds.push(eq(userTable.status, query.status));
      if (query.search) {
        const p = `%${escapeLike(query.search)}%`;
        const s = or(ilike(userTable.name, p), ilike(userTable.email, p));
        if (s) conds.push(s);
      }
      const where = conds.length > 0 ? and(...conds) : undefined;
      const [rows, [cnt]] = await Promise.all([
        this.db
          .select()
          .from(userTable)
          .where(where)
          .orderBy(desc(userTable.createdAt), asc(userTable.id))
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(userTable)
          .where(where),
      ]);
      return { items: await this.hydrate(rows), total: cnt?.count ?? 0 };
    });
  }

  findById(id: string) {
    return dbTry(() => this.loadById(id));
  }

  countActiveSuperAdmins() {
    return dbTry(async () => {
      const [directRows, groupRows] = await Promise.all([
        this.db
          .select({ id: userTable.id })
          .from(userTable)
          .innerJoin(userRoles, eq(userTable.id, userRoles.userId))
          .innerJoin(roles, eq(userRoles.roleId, roles.id))
          .where(
            and(eq(userTable.status, "active"), eq(roles.slug, "super_admin")),
          ),
        this.db
          .select({ id: userTable.id })
          .from(userTable)
          .innerJoin(userGroups, eq(userTable.id, userGroups.userId))
          .innerJoin(groupRoles, eq(userGroups.groupId, groupRoles.groupId))
          .innerJoin(roles, eq(groupRoles.roleId, roles.id))
          .where(
            and(eq(userTable.status, "active"), eq(roles.slug, "super_admin")),
          ),
      ]);
      return new Set([
        ...directRows.map((r) => r.id),
        ...groupRows.map((r) => r.id),
      ]).size;
    });
  }

  create(input: CreateUserInput) {
    return dbTry(async () => {
      const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
      const hash = await Bun.password.hash(input.password, {
        algorithm: "bcrypt",
        cost: 10,
      });
      const uniqueRoles = Array.from(new Set(input.roleIds));
      const uniqueGroups = Array.from(new Set(input.groupIds));
      await this.db.transaction(async (tx) => {
        await tx.insert(userTable).values({
          id,
          name: input.name,
          email: input.email.toLowerCase(),
          emailVerified: true,
          status: "active",
        });
        await tx.insert(account).values({
          id: `acc_${crypto.randomUUID().slice(0, 8)}`,
          accountId: id,
          providerId: "credential",
          userId: id,
          password: hash,
        });
        if (uniqueRoles.length > 0) {
          await tx
            .insert(userRoles)
            .values(uniqueRoles.map((roleId) => ({ userId: id, roleId })));
        }
        if (uniqueGroups.length > 0) {
          await tx
            .insert(userGroups)
            .values(uniqueGroups.map((groupId) => ({ userId: id, groupId })));
        }
      });
      const created = await this.loadById(id);
      if (!created) throw new Error("Failed to load created user");
      return created;
    }, "Email already exists");
  }

  update(id: string, input: UpdateUserInput) {
    return dbTry(async () => {
      await this.db
        .update(userTable)
        .set({
          ...input,
          ...(input.email ? { email: input.email.toLowerCase() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(userTable.id, id));
      return this.loadById(id);
    }, "Email already exists");
  }

  setStatus(id: string, status: UserStatus) {
    return dbTry(async () => {
      await this.db
        .update(userTable)
        .set({ status, updatedAt: new Date() })
        .where(eq(userTable.id, id));
      return this.loadById(id);
    });
  }

  assignRoles(id: string, roleIds: string[]) {
    return dbTry(async () => {
      const uniqueRoleIds = Array.from(new Set(roleIds));
      await this.db.transaction(async (tx) => {
        await tx.delete(userRoles).where(eq(userRoles.userId, id));
        if (uniqueRoleIds.length > 0) {
          await tx
            .insert(userRoles)
            .values(uniqueRoleIds.map((roleId) => ({ userId: id, roleId })));
        }
      });
      return this.loadById(id);
    });
  }

  assignGroups(id: string, groupIds: string[]) {
    return dbTry(async () => {
      const uniqueGroupIds = Array.from(new Set(groupIds));
      await this.db.transaction(async (tx) => {
        await tx.delete(userGroups).where(eq(userGroups.userId, id));
        if (uniqueGroupIds.length > 0) {
          await tx
            .insert(userGroups)
            .values(uniqueGroupIds.map((groupId) => ({ userId: id, groupId })));
        }
      });
      return this.loadById(id);
    });
  }

  resetPassword(id: string, newPassword: string) {
    return dbTry(async () => {
      const hash = await Bun.password.hash(newPassword, {
        algorithm: "bcrypt",
        cost: 10,
      });
      return this.db.transaction(async (tx) => {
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
    });
  }
}

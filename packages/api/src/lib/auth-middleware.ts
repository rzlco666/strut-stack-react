import { hasPermission, resolveEffectivePermissions } from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  groupRoles,
  groups,
  rolePermissions,
  roles,
  userGroups,
  userRoles,
  user as userTable,
} from "@strut/db/schema";
import { eq, inArray } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { MemoryStore } from "../shared/memory-store";
import type { AuthContextUser } from "../shared/ports";
import type { StrutBetterAuth } from "./auth-better";
import { SESSION_COOKIE_NAME, safeTokenEqual } from "./auth-memory";
import { AppError } from "./errors";

export type AuthEnv = {
  Variables: {
    authUser: AuthContextUser;
  };
};

export function resolveMemoryUser(
  store: MemoryStore,
  token: string | undefined,
): AuthContextUser {
  if (!token)
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  const sess = store.sessions.find(
    (s) =>
      safeTokenEqual(s.token, token) && Date.parse(s.expiresAt) > Date.now(),
  );
  if (!sess) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  const u = store.users.find((x) => x.id === sess.userId);
  if (!u) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  if (u.status === "suspended") {
    throw new AppError(
      "ACCOUNT_SUSPENDED",
      "Your account has been suspended",
      403,
    );
  }
  const directRoleIds = store.userRoles.get(u.id) ?? new Set<string>();
  const directRoles = store.roles.filter((r) => directRoleIds.has(r.id));
  const userGroupList = store.groups.filter((g) => g.memberIds.includes(u.id));
  const groupRoleIds = new Set(userGroupList.flatMap((g) => g.roleIds));
  const groupRoleList = store.roles.filter((r) => groupRoleIds.has(r.id));

  const permissions = resolveEffectivePermissions(
    directRoles.flatMap((r) => r.permissions),
    groupRoleList.flatMap((r) => r.permissions),
  );

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    roles: directRoles.map((r) => ({ id: r.id, slug: r.slug, name: r.name })),
    groups: userGroupList.map((g) => ({ id: g.id, name: g.name })),
    effectiveRoleIds: Array.from(new Set([...directRoleIds, ...groupRoleIds])),
    permissions,
    sessionId: sess.id,
  };
}

export async function resolveDbUser(
  db: StrutDb,
  betterAuth: StrutBetterAuth,
  c: Context,
): Promise<AuthContextUser> {
  const session = await betterAuth.api.getSession({
    headers: c.req.raw.headers,
  });
  if (!session?.user) {
    throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  }
  const [u] = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      status: userTable.status,
    })
    .from(userTable)
    .where(eq(userTable.id, session.user.id));
  if (!u) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  if (u.status === "suspended") {
    throw new AppError(
      "ACCOUNT_SUSPENDED",
      "Your account has been suspended",
      403,
    );
  }
  const [uRoles, uGroups] = await Promise.all([
    db
      .select({ id: roles.id, slug: roles.slug, name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, u.id)),
    db
      .select({ id: groups.id, name: groups.name })
      .from(userGroups)
      .innerJoin(groups, eq(userGroups.groupId, groups.id))
      .where(eq(userGroups.userId, u.id)),
  ]);

  const directIds = uRoles.map((r) => r.id);
  const gIds = uGroups.map((g) => g.id);
  const gRoles =
    gIds.length > 0
      ? await db
          .select({ roleId: groupRoles.roleId })
          .from(groupRoles)
          .where(inArray(groupRoles.groupId, gIds))
      : [];
  const allRoleIds = Array.from(
    new Set([...directIds, ...gRoles.map((r) => r.roleId)]),
  );
  const perms =
    allRoleIds.length > 0
      ? await db
          .select({ code: rolePermissions.permissionCode })
          .from(rolePermissions)
          .where(inArray(rolePermissions.roleId, allRoleIds))
      : [];

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status === "suspended" ? "suspended" : "active",
    roles: uRoles,
    groups: uGroups,
    effectiveRoleIds: allRoleIds,
    permissions: resolveEffectivePermissions(
      perms.map((p) => p.code),
      [],
    ),
    sessionId: session.session.id,
  };
}

export function createRequireAuth(
  resolver: (c: Context) => Promise<AuthContextUser>,
): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authUser = await resolver(c);
    c.set("authUser", authUser);
    return next();
  };
}

export function createMemoryAuthResolver(store: MemoryStore) {
  return async (c: Context) =>
    resolveMemoryUser(store, getCookie(c, SESSION_COOKIE_NAME));
}

export function requirePermission(
  required: string,
): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authUser = c.get("authUser");
    if (!authUser || !hasPermission(authUser.permissions, required)) {
      throw new AppError(
        "FORBIDDEN",
        "You do not have permission to perform this action",
        403,
      );
    }
    return next();
  };
}

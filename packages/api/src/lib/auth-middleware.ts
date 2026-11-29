import {
  err,
  hasPermission,
  ok,
  type Result,
  resolveEffectivePermissions,
} from "@strut/core";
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
import { type DomainError, dbTry } from "./domain-error";
import { respondError } from "./respond";

export type AuthEnv = {
  Variables: {
    authUser: AuthContextUser;
  };
};

export function resolveMemoryUser(
  store: MemoryStore,
  token: string | undefined,
): Result<AuthContextUser, DomainError> {
  if (!token) {
    return err({ type: "UNAUTHORIZED", message: "Authentication required" });
  }
  const sess = store.sessions.find(
    (s) =>
      safeTokenEqual(s.token, token) && Date.parse(s.expiresAt) > Date.now(),
  );
  if (!sess) {
    return err({ type: "UNAUTHORIZED", message: "Authentication required" });
  }
  const u = store.users.find((x) => x.id === sess.userId);
  if (!u) {
    return err({ type: "UNAUTHORIZED", message: "Authentication required" });
  }
  if (u.status === "suspended") {
    return err({
      type: "ACCOUNT_SUSPENDED",
      message: "Your account has been suspended",
    });
  }
  const directRoleIds = store.userRoles.get(u.id) ?? new Set<string>();
  const directRoles = store.roles.filter((r) => directRoleIds.has(r.id));
  const userGroupList = store.groups.filter((g) => g.memberIds.includes(u.id));
  const groupRoleIds = new Set(userGroupList.flatMap((g) => g.roleIds));
  const groupRoleList = store.roles.filter((r) => groupRoleIds.has(r.id));

  return ok({
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    roles: directRoles.map((r) => ({ id: r.id, slug: r.slug, name: r.name })),
    groups: userGroupList.map((g) => ({ id: g.id, name: g.name })),
    effectiveRoleIds: Array.from(new Set([...directRoleIds, ...groupRoleIds])),
    permissions: resolveEffectivePermissions(
      directRoles.flatMap((r) => r.permissions),
      groupRoleList.flatMap((r) => r.permissions),
    ),
    sessionId: sess.id,
  });
}

export async function resolveDbUser(
  db: StrutDb,
  betterAuth: StrutBetterAuth,
  c: Context,
): Promise<Result<AuthContextUser, DomainError>> {
  const sessRes = await dbTry(() =>
    betterAuth.api.getSession({ headers: c.req.raw.headers }),
  );
  if (!sessRes.ok) return sessRes;
  const session = sessRes.data;
  if (!session?.user) {
    return err({ type: "UNAUTHORIZED", message: "Authentication required" });
  }

  const userRes = await dbTry(async () => {
    const [u] = await db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        status: userTable.status,
      })
      .from(userTable)
      .where(eq(userTable.id, session.user.id));
    return u ?? null;
  });
  if (!userRes.ok) return userRes;
  const u = userRes.data;
  if (!u) {
    return err({ type: "UNAUTHORIZED", message: "Authentication required" });
  }
  if (u.status === "suspended") {
    return err({
      type: "ACCOUNT_SUSPENDED",
      message: "Your account has been suspended",
    });
  }

  const rgRes = await dbTry(() =>
    Promise.all([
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
    ]),
  );
  if (!rgRes.ok) return rgRes;
  const [uRoles, uGroups] = rgRes.data;

  const gIds = uGroups.map((g) => g.id);
  const gRolesRes =
    gIds.length > 0
      ? await dbTry(() =>
          db
            .select({ roleId: groupRoles.roleId })
            .from(groupRoles)
            .where(inArray(groupRoles.groupId, gIds)),
        )
      : ok([] as { roleId: string }[]);
  if (!gRolesRes.ok) return gRolesRes;

  const allRoleIds = Array.from(
    new Set([
      ...uRoles.map((r) => r.id),
      ...gRolesRes.data.map((r) => r.roleId),
    ]),
  );
  const permsRes =
    allRoleIds.length > 0
      ? await dbTry(() =>
          db
            .select({ code: rolePermissions.permissionCode })
            .from(rolePermissions)
            .where(inArray(rolePermissions.roleId, allRoleIds)),
        )
      : ok([] as { code: string }[]);
  if (!permsRes.ok) return permsRes;

  return ok({
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status === "suspended" ? "suspended" : "active",
    roles: uRoles,
    groups: uGroups,
    effectiveRoleIds: allRoleIds,
    permissions: resolveEffectivePermissions(
      permsRes.data.map((p) => p.code),
      [],
    ),
    sessionId: session.session.id,
  });
}

export function createRequireAuth(
  resolver: (c: Context) => Promise<Result<AuthContextUser, DomainError>>,
): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authRes = await resolver(c);
    if (!authRes.ok) return respondError(c, authRes.error);
    c.set("authUser", authRes.data);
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
      return respondError(c, {
        type: "FORBIDDEN",
        message: "You do not have permission to perform this action",
      });
    }
    return next();
  };
}

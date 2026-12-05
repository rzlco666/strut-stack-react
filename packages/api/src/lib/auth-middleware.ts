import {
  err,
  hasPermission,
  ok,
  type Result,
  resolveEffectivePermissions,
  WILDCARD_PERMISSION,
  type WorkspaceMembershipSummary,
} from "@strut/core";
import { type StrutDb, withSystemDb } from "@strut/db";
import {
  groupRoles,
  groups,
  rolePermissions,
  roles,
  session as sessionTable,
  userGroups,
  userRoles,
  user as userTable,
  workspaceMembers,
  workspaces,
} from "@strut/db/schema";
import { and, eq, inArray } from "drizzle-orm";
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
    requestId?: string;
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

  const activeMemberships = store.workspaceMembers.filter(
    (m) => m.userId === u.id && m.status === "active",
  );
  const accessibleWorkspaces = u.isPlatformAdmin
    ? store.workspaces
    : store.workspaces.filter((w) =>
        activeMemberships.some((m) => m.workspaceId === w.id),
      );

  if (accessibleWorkspaces.length === 0) {
    return err({
      type: "NO_WORKSPACE_ACCESS",
      message: "You do not have access to any workspace",
    });
  }

  const activeWs =
    accessibleWorkspaces.find((w) => w.id === sess.activeWorkspaceId) ??
    accessibleWorkspaces.find((w) => w.status === "active") ??
    accessibleWorkspaces[0];

  if (!activeWs) {
    return err({
      type: "NO_WORKSPACE_ACCESS",
      message: "You do not have access to any workspace",
    });
  }
  if (sess.activeWorkspaceId !== activeWs.id) {
    sess.activeWorkspaceId = activeWs.id;
  }

  const workspaceSummaries: WorkspaceMembershipSummary[] =
    accessibleWorkspaces.map((w) => {
      const rIds = store.userRoles.get(`${w.id}:${u.id}`) ?? new Set<string>();
      const roleNames = store.roles
        .filter((r) => r.workspaceId === w.id && rIds.has(r.id))
        .map((r) => r.name);
      if (u.isPlatformAdmin && roleNames.length === 0) {
        roleNames.push("Platform Admin");
      }
      return {
        id: w.id,
        slug: w.slug,
        name: w.name,
        plan: w.plan,
        status: w.status,
        region: w.region,
        roleNames,
      };
    });

  const activeSummary =
    workspaceSummaries.find((w) => w.id === activeWs.id) ??
    workspaceSummaries[0];
  if (!activeSummary) {
    return err({
      type: "NO_WORKSPACE_ACCESS",
      message: "You do not have access to any workspace",
    });
  }

  const wsId = activeWs.id;
  const directRoleIds =
    store.userRoles.get(`${wsId}:${u.id}`) ?? new Set<string>();
  const directRoles = store.roles.filter(
    (r) => r.workspaceId === wsId && directRoleIds.has(r.id),
  );
  const userGroupList = store.groups.filter(
    (g) => g.workspaceId === wsId && g.memberIds.includes(u.id),
  );
  const groupRoleIds = new Set(userGroupList.flatMap((g) => g.roleIds));
  const groupRoleList = store.roles.filter(
    (r) => r.workspaceId === wsId && groupRoleIds.has(r.id),
  );

  const basePerms = resolveEffectivePermissions(
    directRoles.flatMap((r) => r.permissions),
    groupRoleList.flatMap((r) => r.permissions),
  );
  const permissions = u.isPlatformAdmin
    ? Array.from(new Set([...basePerms, WILDCARD_PERMISSION]))
    : basePerms;

  return ok({
    id: u.id,
    name: u.name,
    email: u.email,
    status: u.status,
    isPlatformAdmin: u.isPlatformAdmin,
    activeWorkspaceId: wsId,
    activeWorkspace: activeSummary,
    workspaces: workspaceSummaries,
    roles: directRoles.map((r) => ({ id: r.id, slug: r.slug, name: r.name })),
    groups: userGroupList.map((g) => ({ id: g.id, name: g.name })),
    effectiveRoleIds: Array.from(new Set([...directRoleIds, ...groupRoleIds])),
    permissions,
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

  return dbTry(async () =>
    withSystemDb(db, async (tx) => {
      const [u] = await tx
        .select({
          id: userTable.id,
          name: userTable.name,
          email: userTable.email,
          status: userTable.status,
          isPlatformAdmin: userTable.isPlatformAdmin,
        })
        .from(userTable)
        .where(eq(userTable.id, session.user.id));

      if (!u) {
        return err({
          type: "UNAUTHORIZED",
          message: "Authentication required",
        } as const);
      }
      if (u.status === "suspended") {
        return err({
          type: "ACCOUNT_SUSPENDED",
          message: "Your account has been suspended",
        } as const);
      }

      const allWs = await tx.select().from(workspaces);
      const memRows = await tx
        .select()
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.userId, u.id),
            eq(workspaceMembers.status, "active"),
          ),
        );
      const sessRow = await tx
        .select({ activeWorkspaceId: sessionTable.activeWorkspaceId })
        .from(sessionTable)
        .where(eq(sessionTable.id, session.session.id));

      const memberWsIds = new Set(memRows.map((m) => m.workspaceId));
      const accessible = u.isPlatformAdmin
        ? allWs
        : allWs.filter((w) => memberWsIds.has(w.id));

      if (accessible.length === 0) {
        return err({
          type: "NO_WORKSPACE_ACCESS",
          message: "You do not have access to any workspace",
        } as const);
      }

      const currentActiveId = sessRow[0]?.activeWorkspaceId ?? null;
      const activeWs =
        accessible.find((w) => w.id === currentActiveId) ??
        accessible.find((w) => w.status === "active") ??
        accessible[0];

      if (!activeWs) {
        return err({
          type: "NO_WORKSPACE_ACCESS",
          message: "You do not have access to any workspace",
        } as const);
      }

      if (currentActiveId !== activeWs.id) {
        await tx
          .update(sessionTable)
          .set({ activeWorkspaceId: activeWs.id })
          .where(eq(sessionTable.id, session.session.id));
      }

      const allUserRoles = await tx
        .select({
          workspaceId: userRoles.workspaceId,
          id: roles.id,
          slug: roles.slug,
          name: roles.name,
        })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(eq(userRoles.userId, u.id));

      const workspaceSummaries: WorkspaceMembershipSummary[] = accessible.map(
        (w) => {
          const roleNames = allUserRoles
            .filter((r) => r.workspaceId === w.id)
            .map((r) => r.name);
          if (u.isPlatformAdmin && roleNames.length === 0) {
            roleNames.push("Platform Admin");
          }
          return {
            id: w.id,
            slug: w.slug,
            name: w.name,
            plan: w.plan,
            status: w.status,
            region: w.region,
            roleNames,
          };
        },
      );

      const activeSummary =
        workspaceSummaries.find((w) => w.id === activeWs.id) ??
        workspaceSummaries[0];
      if (!activeSummary) {
        return err({
          type: "NO_WORKSPACE_ACCESS",
          message: "You do not have access to any workspace",
        } as const);
      }

      const uRoles = allUserRoles
        .filter((r) => r.workspaceId === activeWs.id)
        .map(({ id, slug, name }) => ({ id, slug, name }));

      const uGroups = await tx
        .select({ id: groups.id, name: groups.name })
        .from(userGroups)
        .innerJoin(groups, eq(userGroups.groupId, groups.id))
        .where(
          and(
            eq(userGroups.workspaceId, activeWs.id),
            eq(userGroups.userId, u.id),
          ),
        );

      const gIds = uGroups.map((g) => g.id);
      const gRoles =
        gIds.length > 0
          ? await tx
              .select({ roleId: groupRoles.roleId })
              .from(groupRoles)
              .where(
                and(
                  eq(groupRoles.workspaceId, activeWs.id),
                  inArray(groupRoles.groupId, gIds),
                ),
              )
          : [];

      const allRoleIds = Array.from(
        new Set([...uRoles.map((r) => r.id), ...gRoles.map((r) => r.roleId)]),
      );

      const perms =
        allRoleIds.length > 0
          ? await tx
              .select({ code: rolePermissions.permissionCode })
              .from(rolePermissions)
              .where(
                and(
                  eq(rolePermissions.workspaceId, activeWs.id),
                  inArray(rolePermissions.roleId, allRoleIds),
                ),
              )
          : [];

      const basePerms = resolveEffectivePermissions(
        perms.map((p) => p.code),
        [],
      );
      const permissions = u.isPlatformAdmin
        ? Array.from(new Set([...basePerms, WILDCARD_PERMISSION]))
        : basePerms;

      return ok({
        id: u.id,
        name: u.name,
        email: u.email,
        status: u.status,
        isPlatformAdmin: u.isPlatformAdmin,
        activeWorkspaceId: activeWs.id,
        activeWorkspace: activeSummary,
        workspaces: workspaceSummaries,
        roles: uRoles,
        groups: uGroups,
        effectiveRoleIds: allRoleIds,
        permissions,
        sessionId: session.session.id,
      });
    }),
  ).then((outer) => (outer.ok ? outer.data : outer));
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

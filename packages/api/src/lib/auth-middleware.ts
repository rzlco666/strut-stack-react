import { err, hasPermission, ok, type Result } from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  session as sessionTable,
  user as userTable,
  workspaces,
} from "@strut/db/schema";
import { eq } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import type { AuthContextUser, AuthEnv } from "../shared/ports";
import type { StrutBetterAuth } from "./auth-better";
import { hydrateAuthContextUser } from "./auth-hydrate";
import { peekCachedAuthUser } from "./auth-user-cache";
import { type DomainError, dbTry } from "./domain-error";
import { respondError } from "./respond";
import { systemDbRead } from "./tenant-write";

export type { AuthEnv };

export function extractSessionToken(
  cookieHeader: string | undefined,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    if (
      name === "better-auth.session_token" ||
      name === "__Secure-better-auth.session_token"
    ) {
      const val = part.slice(eqIdx + 1).trim();
      return val || undefined;
    }
  }
  return undefined;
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

  return systemDbRead(db, async (tx) => {
    const [row] = await tx
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        status: userTable.status,
        isPlatformAdmin: userTable.isPlatformAdmin,
        activeWorkspaceId: sessionTable.activeWorkspaceId,
        activeAuthzVersion: workspaces.authzVersion,
      })
      .from(userTable)
      .innerJoin(sessionTable, eq(sessionTable.id, session.session.id))
      .leftJoin(workspaces, eq(workspaces.id, sessionTable.activeWorkspaceId))
      .where(eq(userTable.id, session.user.id));

    if (!row) {
      return err({
        type: "UNAUTHORIZED",
        message: "Authentication required",
      } as const);
    }
    if (row.status === "suspended") {
      return err({
        type: "ACCOUNT_SUSPENDED",
        message: "Your account has been suspended",
      } as const);
    }

    const { activeAuthzVersion, ...u } = row;
    if (
      u.isPlatformAdmin &&
      u.activeWorkspaceId &&
      activeAuthzVersion !== null &&
      activeAuthzVersion !== undefined
    ) {
      const cached = peekCachedAuthUser(
        session.session.id,
        u.activeWorkspaceId,
        activeAuthzVersion,
      );
      if (cached) return ok(cached);
    }

    const sessionWorkspaceAuthz =
      u.isPlatformAdmin &&
      u.activeWorkspaceId &&
      activeAuthzVersion !== null &&
      activeAuthzVersion !== undefined
        ? {
            workspaceId: u.activeWorkspaceId,
            authzVersion: activeAuthzVersion,
          }
        : undefined;

    return hydrateAuthContextUser(
      tx,
      u,
      session.session.id,
      sessionWorkspaceAuthz,
    );
  }).then((outer) => (outer.ok ? outer.data : outer));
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

export function requirePermission(
  required: string,
): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authUser = c.get("authUser");
    if (!(authUser && hasPermission(authUser.permissions, required))) {
      return respondError(c, {
        type: "FORBIDDEN",
        message: "You do not have permission to perform this action",
      });
    }
    return next();
  };
}

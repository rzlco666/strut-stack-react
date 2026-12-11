import { AsyncLocalStorage } from "node:async_hooks";
import { hasPermission } from "@strut/core";
import { type StrutDb, withTenantDb } from "@strut/db";
import type { MiddlewareHandler } from "hono";
import type { AuthEnv } from "../shared/ports";
import { invalidateAuthUserCacheForSession } from "./auth-user-cache";
import { respondError } from "./respond";

export interface TenantContext {
  workspaceId: string;
  userId: string;
  isPlatformAdmin: boolean;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string;
}

const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenantContext<T>(ctx: TenantContext, fn: () => T): T {
  return tenantStorage.run(ctx, fn);
}

export function getTenantContext(): TenantContext | undefined {
  return tenantStorage.getStore();
}

export function resolveScopedWorkspaceId(
  explicit?: string,
): string | undefined {
  const trimmed = explicit?.trim();
  if (trimmed) return trimmed;
  return getTenantContext()?.workspaceId;
}

function isWorkspaceGuardExempt(path: string): boolean {
  return (
    path === "/api/me" ||
    path === "/api/auth/me" ||
    path === "/api/workspaces" ||
    path === "/api/workspaces/switch" ||
    path.startsWith("/api/profile")
  );
}

function checkWorkspaceGuard(
  c: Parameters<MiddlewareHandler<AuthEnv>>[0],
  authUser: NonNullable<AuthEnv["Variables"]["authUser"]>,
) {
  const path = c.req.path;
  if (isWorkspaceGuardExempt(path)) return null;

  const headerWsId = c.req.header("x-workspace-id")?.trim();
  if (headerWsId) {
    const hasAccess =
      authUser.isPlatformAdmin ||
      authUser.workspaces.some((w) => w.id === headerWsId);
    if (!hasAccess) {
      return respondError(c, {
        type: "FORBIDDEN",
        message: "You do not have access to this workspace",
      });
    }
    if (headerWsId !== authUser.activeWorkspaceId) {
      invalidateAuthUserCacheForSession(authUser.sessionId);
      return respondError(c, {
        type: "TENANT_MISMATCH",
        message: "Active workspace changed; refresh context",
      });
    }
  }

  if (
    authUser.activeWorkspace.status === "suspended" &&
    !authUser.isPlatformAdmin
  ) {
    return respondError(c, {
      type: "WORKSPACE_SUSPENDED",
      message: "This workspace is currently suspended",
    });
  }

  if (
    authUser.maintenanceMode &&
    !authUser.isPlatformAdmin &&
    !hasPermission(authUser.permissions, "settings:manage")
  ) {
    return respondError(c, {
      type: "MAINTENANCE_MODE",
      message: "This workspace is in maintenance mode",
    });
  }
  return null;
}

export function tenantContextMiddleware(): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authUser = c.get("authUser");
    if (!authUser) return next();

    const blocked = checkWorkspaceGuard(c, authUser);
    if (blocked) return blocked;

    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim();
    const ipAddress =
      forwarded ||
      c.req.header("x-real-ip")?.trim() ||
      c.req.header("cf-connecting-ip")?.trim() ||
      null;
    const userAgent = c.req.header("user-agent")?.trim() ?? null;
    const requestId =
      c.get("requestId") ??
      (c.req.header("x-request-id")?.trim() || crypto.randomUUID());

    return runWithTenantContext(
      {
        workspaceId: authUser.activeWorkspaceId,
        userId: authUser.id,
        isPlatformAdmin: authUser.isPlatformAdmin,
        ipAddress,
        userAgent,
        requestId,
      },
      () => next(),
    );
  };
}

function isTenantTxExempt(path: string): boolean {
  if (path === "/api/workspaces/switch") return true;
  if (path === "/api/me" || path === "/api/auth/me") return true;
  if (path.endsWith("/reset-password")) return true;
  return false;
}

/** One tenant transaction per authenticated API request; nested withTenantDb reuses the same tx. */
export function tenantTransactionMiddleware(
  db: StrutDb,
): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authUser = c.get("authUser");
    if (!authUser || isTenantTxExempt(c.req.path)) {
      return next();
    }
    return withTenantDb(db, authUser.activeWorkspaceId, async () => next());
  };
}

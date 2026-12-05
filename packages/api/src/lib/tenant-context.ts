import { AsyncLocalStorage } from "node:async_hooks";
import type { MiddlewareHandler } from "hono";
import type { AuthEnv } from "./auth-middleware";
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

function isWorkspaceGuardExempt(path: string): boolean {
  return (
    path === "/api/me" ||
    path === "/api/auth/me" ||
    path === "/api/workspaces" ||
    path === "/api/workspaces/switch" ||
    path.startsWith("/api/profile")
  );
}

export function tenantContextMiddleware(): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const authUser = c.get("authUser");
    if (!authUser) return next();

    const path = c.req.path;
    const headerWsId = c.req.header("x-workspace-id")?.trim();
    if (headerWsId && !isWorkspaceGuardExempt(path)) {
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
        return respondError(c, {
          type: "TENANT_MISMATCH",
          message: "Active workspace changed; refresh context",
        });
      }
    }

    if (
      authUser.activeWorkspace.status === "suspended" &&
      !authUser.isPlatformAdmin &&
      !isWorkspaceGuardExempt(path)
    ) {
      return respondError(c, {
        type: "WORKSPACE_SUSPENDED",
        message: "This workspace is currently suspended",
      });
    }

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

import type { Result } from "@strut/core";
import { createDb } from "@strut/db";
import { sql } from "drizzle-orm";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import {
  createHealthHandler,
  type HealthProbe,
  requestIdMiddleware,
} from "../batteries/observability";
import { createBetterAuth } from "../lib/auth-better";
import {
  type AuthEnv,
  createRequireAuth,
  extractSessionToken,
  resolveDbUser,
} from "../lib/auth-middleware";
import {
  clearSignupPendingOnAuthFailure,
  rejectAuthPasswordPolicy,
} from "../lib/auth-password-gate";
import { invalidateAuthUserCacheForToken } from "../lib/auth-user-cache";
import type { DomainError } from "../lib/domain-error";
import {
  type ApiEnv,
  EMBEDDED_PGLITE_DATABASE_URL,
  parseEnv,
  prepareApiProcessEnv,
} from "../lib/env";
import { createCorsMiddleware, createCsrfOriginGuard } from "../lib/middleware";
import { handleApiError, respondError } from "../lib/respond";
import {
  tenantContextMiddleware,
  tenantTransactionMiddleware,
} from "../lib/tenant-context";
import { resolvePublicSignupWorkspace } from "../lib/workspace-security-policy";
import { composeModules } from "../modules/registry";
import type { AuthContextUser } from "../shared/ports";
import {
  createDefaultStrutPorts,
  type StrutAppOptions,
  type StrutModuleContext,
} from "./module";

function meResponse(c: Context<AuthEnv>) {
  const u = c.get("authUser");
  return c.json({
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      status: u.status,
      isPlatformAdmin: u.isPlatformAdmin,
    },
    activeWorkspace: u.activeWorkspace,
    workspaces: u.workspaces,
    roles: u.roles,
    groups: u.groups,
    permissions: u.permissions,
    maintenanceMode: u.maintenanceMode,
  });
}

function rejectLegacyMemoryRepo(env: ApiEnv): void {
  const legacy = env as ApiEnv & { USE_MEMORY_REPO?: boolean };
  if (legacy.USE_MEMORY_REPO === true) {
    throw new Error(
      "[kernel:invalid] USE_MEMORY_REPO is removed; use embedded PGlite or PostgreSQL",
    );
  }
}

function resolveKernelEnv(options: StrutAppOptions): ApiEnv {
  if (options.env) {
    rejectLegacyMemoryRepo(options.env);
    return options.env;
  }
  const prepared = prepareApiProcessEnv({ ...process.env });
  const parsed = parseEnv(prepared.raw);
  if (!parsed.ok) {
    throw new Error(`[env:invalid] ${parsed.error.message}`);
  }
  return parsed.data;
}

function normalizeBasePath(basePath: string): string {
  const trimmed = basePath.trim();
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (withSlash === "/api") return "/";
  return withSlash.startsWith("/api/") ? withSlash.slice(4) : withSlash;
}

function resolveDbAndAuth(options: StrutAppOptions, env: ApiEnv) {
  const dbUrl = env.DATABASE_APP_URL ?? env.DATABASE_URL;
  if (dbUrl === EMBEDDED_PGLITE_DATABASE_URL && options.db === undefined) {
    throw new Error(
      "[kernel:invalid] Embedded PGlite requires options.db from createPgliteDb()",
    );
  }
  const db =
    options.db !== undefined ? options.db : dbUrl ? createDb(dbUrl) : null;
  const mountAuthRoutes = options.mountAuthRoutes !== false;
  const betterAuth =
    db && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
      ? createBetterAuth(
          db,
          env.BETTER_AUTH_SECRET,
          env.BETTER_AUTH_URL,
          env.WEB_ORIGIN,
        )
      : null;
  if (mountAuthRoutes && !betterAuth) {
    throw new Error(
      "[kernel:invalid] Database and Better Auth credentials are required when auth routes are enabled",
    );
  }
  return { db, mountAuthRoutes, betterAuth };
}

function buildPublicSettingsHandler(
  db: ReturnType<typeof createDb> | null,
  meta: {
    appName: string;
    tagline: string;
    allowPublicSignUp: boolean;
    glassIntensity: string;
    maintenanceMode: boolean;
  },
) {
  return async (c: Context) => {
    c.header("Cache-Control", "public, max-age=30");
    const signupOpen = db
      ? (await resolvePublicSignupWorkspace(db)) !== null
      : meta.allowPublicSignUp;
    return c.json({ ...meta, allowPublicSignUp: signupOpen });
  };
}

async function handleAuthRequest(
  c: Context,
  db: ReturnType<typeof createDb> | null,
  betterAuth: ReturnType<typeof createBetterAuth>,
) {
  if (db) {
    const rejected = await rejectAuthPasswordPolicy(db, betterAuth, c.req.raw);
    if (rejected) return rejected;
  }
  const res = await betterAuth.handler(c.req.raw);
  if (c.req.method === "POST" && res.ok) {
    const token = extractSessionToken(c.req.header("cookie"));
    if (token) invalidateAuthUserCacheForToken(token);
  }
  return clearSignupPendingOnAuthFailure(c.req.raw, res);
}

function mountAuthEndpoints(
  baseApp: Hono<AuthEnv>,
  db: ReturnType<typeof createDb> | null,
  betterAuth: ReturnType<typeof createBetterAuth> | null,
  mountAuthRoutes: boolean,
  requireAuthMiddleware: MiddlewareHandler<AuthEnv>,
) {
  if (!(mountAuthRoutes && betterAuth)) return;
  baseApp.get("/api/auth/me", requireAuthMiddleware, (c) => {
    c.header("Cache-Control", "no-store");
    return meResponse(c);
  });
  baseApp.all("/api/auth/*", (c) => handleAuthRequest(c, db, betterAuth));
  baseApp.get("/api/me", requireAuthMiddleware, (c) => {
    c.header("Cache-Control", "no-store");
    return meResponse(c);
  });
}

function buildResolveMeAfterSwitch(
  authResolver:
    | ((c: Context) => Promise<Result<AuthContextUser, DomainError>>)
    | null,
) {
  return async (c: Context<AuthEnv>) => {
    if (!authResolver) {
      return respondError(c, {
        type: "UNAUTHORIZED",
        message: "Authentication required",
      });
    }
    const res = await authResolver(c);
    if (!res.ok) return respondError(c, res.error);
    c.set("authUser", res.data);
    return meResponse(c);
  };
}

export function createStrutApp(options: StrutAppOptions = {}) {
  const env = resolveKernelEnv(options);
  const { db, mountAuthRoutes, betterAuth } = resolveDbAndAuth(options, env);
  const ports = createDefaultStrutPorts(options.ports);

  function buildAuthMiddleware(
    db: ReturnType<typeof createDb> | null,
    betterAuth: ReturnType<typeof createBetterAuth> | null,
  ) {
    const authResolver =
      betterAuth && db
        ? (c: Context) => resolveDbUser(db, betterAuth, c)
        : null;
    const denyAuth: MiddlewareHandler<AuthEnv> = async (c, _next) =>
      respondError(c, {
        type: "UNAUTHORIZED",
        message: "Authentication required",
      });
    const requireAuthMiddleware: MiddlewareHandler<AuthEnv> =
      authResolver !== null ? createRequireAuth(authResolver) : denyAuth;
    return { authResolver, requireAuthMiddleware };
  }

  const { authResolver, requireAuthMiddleware } = buildAuthMiddleware(
    db,
    betterAuth,
  );

  const resolveMeAfterSwitch = buildResolveMeAfterSwitch(authResolver);

  function buildHealthProbe(
    options: StrutAppOptions,
    db: ReturnType<typeof createDb> | null,
  ): HealthProbe | undefined {
    if (options.healthProbe) return options.healthProbe;
    if (!db) return undefined;
    return async () => {
      await db.execute(sql`SELECT 1`);
      return true;
    };
  }

  const healthProbe = buildHealthProbe(options, db);

  function buildPublicMeta(options: StrutAppOptions) {
    return {
      appName:
        options.brandName ?? options.publicSettings?.brandName ?? "Strut Stack",
      tagline:
        options.publicSettings?.tagline ??
        "Multi-tenant enterprise admin stack",
      allowPublicSignUp: options.publicSettings?.allowPublicSignUp ?? true,
      glassIntensity: options.publicSettings?.glassIntensity ?? "liquid",
      maintenanceMode: options.publicSettings?.maintenanceMode ?? false,
    };
  }

  const {
    appName,
    tagline,
    allowPublicSignUp,
    glassIntensity,
    maintenanceMode,
  } = buildPublicMeta(options);

  const baseApp = new Hono<AuthEnv>()
    .onError(handleApiError)
    .use("*", secureHeaders())
    .use("*", requestIdMiddleware())
    .use("*", createCorsMiddleware(env.WEB_ORIGIN))
    .use(
      "/api/*",
      bodyLimit({
        maxSize: 1024 * 1024,
        onError: (c) =>
          c.json(
            {
              error: {
                code: "PAYLOAD_TOO_LARGE",
                message: "Request body too large",
              },
            },
            413,
          ),
      }),
    )
    .use(
      "/api/*",
      createCsrfOriginGuard(env.WEB_ORIGIN, env.NODE_ENV === "production"),
    )
    .get("/api/health", createHealthHandler(healthProbe))
    .get(
      "/api/settings/public",
      buildPublicSettingsHandler(db, {
        appName,
        tagline,
        allowPublicSignUp,
        glassIntensity,
        maintenanceMode,
      }),
    );

  mountAuthEndpoints(
    baseApp,
    db,
    betterAuth,
    mountAuthRoutes,
    requireAuthMiddleware,
  );

  const finalModules = composeModules(
    options.modules ?? [],
    options.overrides ?? [],
    options.excludeModules ? { exclude: options.excludeModules } : undefined,
  );

  const moduleCtx: StrutModuleContext = {
    env,
    db,
    ports,
    resolveMeAfterSwitch,
  };

  const publicApi = new Hono<AuthEnv>().use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  const useRequestTenantTx =
    options.requestTenantTransaction ?? env.NODE_ENV === "production";
  const protectedApi = new Hono<AuthEnv>().use("*", requireAuthMiddleware);
  protectedApi.use("*", tenantContextMiddleware());
  if (db && useRequestTenantTx) {
    protectedApi.use("*", tenantTransactionMiddleware(db));
  }
  protectedApi.use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  const enforceAuth = options.requireAuth ?? true;
  let hasPublic = false;
  let hasProtected = false;

  for (const mod of finalModules) {
    const sub = new Hono<AuthEnv>();
    mod.register(sub, moduleCtx);
    const mountPath = normalizeBasePath(mod.basePath);
    if (!enforceAuth || mod.public === true) {
      publicApi.route(mountPath, sub);
      hasPublic = true;
    } else {
      protectedApi.route(mountPath, sub);
      hasProtected = true;
    }
  }

  if (hasPublic) {
    baseApp.route("/api", publicApi);
  }
  if (hasProtected) {
    baseApp.route("/api", protectedApi);
  }

  return baseApp;
}

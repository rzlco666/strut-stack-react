import { createDb } from "@strut/db";
import { sql } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import {
  createHealthHandler,
  type HealthProbe,
  requestIdMiddleware,
} from "../batteries/observability";
import { createBetterAuth } from "../lib/auth-better";
import { createMemoryAuthRoutes } from "../lib/auth-memory";
import {
  type AuthEnv,
  createMemoryAuthResolver,
  createRequireAuth,
  resolveDbUser,
} from "../lib/auth-middleware";
import { type ApiEnv, parseEnv } from "../lib/env";
import { handleApiError } from "../lib/errors";
import { createCorsMiddleware, createCsrfOriginGuard } from "../lib/middleware";
import { respondError } from "../lib/respond";
import { tenantContextMiddleware } from "../lib/tenant-context";
import { composeModules } from "../modules/registry";
import { MemoryStore } from "../shared/memory-store";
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
  });
}

function resolveKernelEnv(options: StrutAppOptions): ApiEnv {
  if (options.env) return options.env;
  if (options.store || options.db === null || !process.env.DATABASE_URL) {
    return {
      NODE_ENV: "test",
      USE_MEMORY_REPO: true,
      PORT: 3001,
      WEB_ORIGIN: "http://localhost:5173",
    };
  }
  const parsed = parseEnv(process.env);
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

export function createStrutApp(options: StrutAppOptions = {}) {
  const env = resolveKernelEnv(options);
  const dbUrl = env.DATABASE_APP_URL ?? env.DATABASE_URL;
  const db =
    options.db !== undefined
      ? options.db
      : env.USE_MEMORY_REPO || !dbUrl
        ? null
        : createDb(dbUrl);
  const store = options.store ?? new MemoryStore();
  const ports = createDefaultStrutPorts(options.ports);

  const betterAuth =
    db && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
      ? createBetterAuth(
          db,
          env.BETTER_AUTH_SECRET,
          env.BETTER_AUTH_URL,
          env.WEB_ORIGIN,
        )
      : null;

  const authResolver =
    betterAuth && db
      ? (c: Context) => resolveDbUser(db, betterAuth, c)
      : createMemoryAuthResolver(store);
  const requireAuthMiddleware = createRequireAuth(authResolver);

  const resolveMeAfterSwitch = async (c: Context<AuthEnv>) => {
    const res = await authResolver(c);
    if (!res.ok) return respondError(c, res.error);
    c.set("authUser", res.data);
    return meResponse(c);
  };

  const healthProbe: HealthProbe | undefined =
    options.healthProbe ??
    (db
      ? async () => {
          await db.execute(sql`SELECT 1`);
          return true;
        }
      : undefined);

  const appName =
    options.brandName ?? options.publicSettings?.brandName ?? "Strut Stack";
  const tagline =
    options.publicSettings?.tagline ?? "Multi-tenant enterprise admin stack";
  const allowPublicSignUp = options.publicSettings?.allowPublicSignUp ?? true;
  const glassIntensity = options.publicSettings?.glassIntensity ?? "liquid";
  const maintenanceMode = options.publicSettings?.maintenanceMode ?? false;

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
    .get("/api/settings/public", (c) => {
      c.header("Cache-Control", "public, max-age=30");
      return c.json({
        appName,
        tagline,
        allowPublicSignUp,
        glassIntensity,
        maintenanceMode,
      });
    });

  if (options.mountAuthRoutes !== false) {
    baseApp.get("/api/auth/me", requireAuthMiddleware, (c) => {
      c.header("Cache-Control", "no-store");
      return meResponse(c);
    });
    if (betterAuth) {
      baseApp.all("/api/auth/*", (c) => betterAuth.handler(c.req.raw));
    } else {
      baseApp.route("/api/auth", createMemoryAuthRoutes(store, env.WEB_ORIGIN));
    }
    baseApp.get("/api/me", requireAuthMiddleware, (c) => {
      c.header("Cache-Control", "no-store");
      return meResponse(c);
    });
  }

  const finalModules = composeModules(
    options.modules ?? [],
    options.overrides ?? [],
    options.excludeModules ? { exclude: options.excludeModules } : undefined,
  );

  const moduleCtx: StrutModuleContext = {
    env,
    db,
    store,
    ports,
    resolveMeAfterSwitch,
  };

  const publicApi = new Hono<AuthEnv>().use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  const protectedApi = new Hono<AuthEnv>()
    .use("*", requireAuthMiddleware)
    .use("*", tenantContextMiddleware())
    .use("*", async (c, next) => {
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

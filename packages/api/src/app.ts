import { createDb } from "@strut/db";
import { sql } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import {
  createHealthHandler,
  type HealthProbe,
  requestIdMiddleware,
} from "./batteries/observability";
import type { StrutPorts } from "./kernel/module";
import { createBetterAuth } from "./lib/auth-better";
import { createMemoryAuthRoutes } from "./lib/auth-memory";
import {
  type AuthEnv,
  createMemoryAuthResolver,
  createRequireAuth,
  resolveDbUser,
} from "./lib/auth-middleware";
import { type ApiEnv, parseEnv } from "./lib/env";
import { handleApiError } from "./lib/errors";
import { createCorsMiddleware, createCsrfOriginGuard } from "./lib/middleware";
import { respondError } from "./lib/respond";
import { tenantContextMiddleware } from "./lib/tenant-context";
import { AnalyticsService } from "./modules/analytics/application/analytics.service";
import { DrizzleAnalyticsRepository } from "./modules/analytics/infrastructure/analytics.drizzle";
import { MemoryAnalyticsRepository } from "./modules/analytics/infrastructure/analytics.memory";
import { createAnalyticsRoutes } from "./modules/analytics/presentation/analytics.routes";
import { ApprovalsService } from "./modules/approvals/application/approvals.service";
import { DrizzleApprovalsRepository } from "./modules/approvals/infrastructure/approvals.drizzle";
import { MemoryApprovalsRepository } from "./modules/approvals/infrastructure/approvals.memory";
import { createApprovalsRoutes } from "./modules/approvals/presentation/approvals.routes";
import { AuditService } from "./modules/audit/application/audit.service";
import { DrizzleAuditRepository } from "./modules/audit/infrastructure/audit.drizzle";
import { MemoryAuditRepository } from "./modules/audit/infrastructure/audit.memory";
import { createAuditRoutes } from "./modules/audit/presentation/audit.routes";
import { GroupsService } from "./modules/groups/application/groups.service";
import { DrizzleGroupsRepository } from "./modules/groups/infrastructure/groups.drizzle";
import { MemoryGroupsRepository } from "./modules/groups/infrastructure/groups.memory";
import { createGroupsRoutes } from "./modules/groups/presentation/groups.routes";
import { NavigationService } from "./modules/navigation/application/navigation.service";
import { DrizzleNavigationRepository } from "./modules/navigation/infrastructure/navigation.drizzle";
import { MemoryNavigationRepository } from "./modules/navigation/infrastructure/navigation.memory";
import { createNavigationRoutes } from "./modules/navigation/presentation/navigation.routes";
import { NotificationsService } from "./modules/notifications/application/notifications.service";
import { DrizzleNotificationsRepository } from "./modules/notifications/infrastructure/notifications.drizzle";
import { MemoryNotificationsRepository } from "./modules/notifications/infrastructure/notifications.memory";
import { createNotificationsRoutes } from "./modules/notifications/presentation/notifications.routes";
import { ProfileService } from "./modules/profile/application/profile.service";
import { DrizzleProfileRepository } from "./modules/profile/infrastructure/profile.drizzle";
import { MemoryProfileRepository } from "./modules/profile/infrastructure/profile.memory";
import { createProfileRoutes } from "./modules/profile/presentation/profile.routes";
import { RbacService } from "./modules/rbac/application/rbac.service";
import { DrizzleRbacRepository } from "./modules/rbac/infrastructure/rbac.drizzle";
import { MemoryRbacRepository } from "./modules/rbac/infrastructure/rbac.memory";
import { createRbacRoutes } from "./modules/rbac/presentation/rbac.routes";
import { RecordsService } from "./modules/records/application/records.service";
import { DrizzleRecordsRepository } from "./modules/records/infrastructure/records.drizzle";
import { MemoryRecordsRepository } from "./modules/records/infrastructure/records.memory";
import { createRecordsRoutes } from "./modules/records/presentation/records.routes";
import { SettingsService } from "./modules/settings/application/settings.service";
import {
  DrizzleSettingsRepository,
  MemorySettingsRepository,
} from "./modules/settings/infrastructure/settings.repo";
import { createSettingsRoutes } from "./modules/settings/presentation/settings.routes";
import { UsersService } from "./modules/users/application/users.service";
import { DrizzleUsersRepository } from "./modules/users/infrastructure/users.drizzle";
import { MemoryUsersRepository } from "./modules/users/infrastructure/users.memory";
import { createUsersRoutes } from "./modules/users/presentation/users.routes";
import { WebhooksService } from "./modules/webhooks/application/webhooks.service";
import { DrizzleWebhooksRepository } from "./modules/webhooks/infrastructure/webhooks.drizzle";
import { MemoryWebhooksRepository } from "./modules/webhooks/infrastructure/webhooks.memory";
import { createWebhooksRoutes } from "./modules/webhooks/presentation/webhooks.routes";
import { WorkspacesService } from "./modules/workspaces/application/workspaces.service";
import { DrizzleWorkspacesRepository } from "./modules/workspaces/infrastructure/workspaces.drizzle";
import { MemoryWorkspacesRepository } from "./modules/workspaces/infrastructure/workspaces.memory";
import { createWorkspacesRoutes } from "./modules/workspaces/presentation/workspaces.routes";
import { MemoryStore } from "./shared/memory-store";

export interface AppDeps {
  env?: ApiEnv;
  store?: MemoryStore;
  ports?: Partial<StrutPorts>;
  publicBrandName?: string;
  healthProbe?: HealthProbe;
}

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

function resolveEnv(deps: AppDeps): ApiEnv {
  if (deps.env) return deps.env;
  if (deps.store) {
    return {
      NODE_ENV: "test",
      USE_MEMORY_REPO: true,
      PORT: 3001,
      WEB_ORIGIN: "http://localhost:5173",
    };
  }
  const parsed = parseEnv(process.env);
  if (!parsed.ok) {
    console.error("[env:invalid]", parsed.error.message);
    process.exit(1);
  }
  return parsed.data;
}

export function createApp(deps: AppDeps = {}) {
  const env = resolveEnv(deps);
  const dbUrl = env.DATABASE_APP_URL ?? env.DATABASE_URL;
  const db = env.USE_MEMORY_REPO || !dbUrl ? null : createDb(dbUrl);
  let memCache = deps.store ?? null;
  const getMem = () => {
    memCache ??= new MemoryStore();
    return memCache;
  };
  const betterAuth =
    db && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
      ? createBetterAuth(
          db,
          env.BETTER_AUTH_SECRET,
          env.BETTER_AUTH_URL,
          env.WEB_ORIGIN,
        )
      : null;

  const auditService = new AuditService(
    db ? new DrizzleAuditRepository(db) : new MemoryAuditRepository(getMem()),
  );
  const profileRepo = db
    ? new DrizzleProfileRepository(db)
    : new MemoryProfileRepository(getMem());
  const notifService = new NotificationsService(
    db
      ? new DrizzleNotificationsRepository(db)
      : new MemoryNotificationsRepository(getMem()),
    profileRepo,
  );
  const webhooksService = new WebhooksService(
    db
      ? new DrizzleWebhooksRepository(db)
      : new MemoryWebhooksRepository(getMem()),
    auditService,
    env.USE_MEMORY_REPO || env.NODE_ENV === "test",
    deps.ports?.queue,
  );
  const recordsRepo = db
    ? new DrizzleRecordsRepository(db)
    : new MemoryRecordsRepository(getMem());
  const recordsService = new RecordsService(
    recordsRepo,
    auditService,
    notifService,
    webhooksService,
  );
  const groupsRepo = db
    ? new DrizzleGroupsRepository(db)
    : new MemoryGroupsRepository(getMem());
  const rbacRepo = db
    ? new DrizzleRbacRepository(db)
    : new MemoryRbacRepository(getMem());
  const usersRepo = db
    ? new DrizzleUsersRepository(db)
    : new MemoryUsersRepository(getMem());
  const usersService = new UsersService(
    usersRepo,
    auditService,
    notifService,
    rbacRepo,
    groupsRepo,
  );
  const groupsService = new GroupsService(
    groupsRepo,
    auditService,
    notifService,
    rbacRepo,
  );
  const rbacService = new RbacService(rbacRepo, auditService);
  const profileService = new ProfileService(profileRepo);
  const settingsService = new SettingsService(
    db
      ? new DrizzleSettingsRepository(db)
      : new MemorySettingsRepository(getMem()),
    auditService,
    rbacRepo,
  );
  const navigationService = new NavigationService(
    db
      ? new DrizzleNavigationRepository(db)
      : new MemoryNavigationRepository(getMem()),
    auditService,
  );
  const workspacesService = new WorkspacesService(
    db
      ? new DrizzleWorkspacesRepository(db)
      : new MemoryWorkspacesRepository(getMem()),
    auditService,
  );
  const approvalsService = new ApprovalsService(
    db
      ? new DrizzleApprovalsRepository(db)
      : new MemoryApprovalsRepository(getMem()),
    auditService,
    notifService,
    usersRepo,
    recordsRepo,
    webhooksService,
  );
  const analyticsService = new AnalyticsService(
    db
      ? new DrizzleAnalyticsRepository(db)
      : new MemoryAnalyticsRepository(getMem()),
  );

  const authResolver =
    betterAuth && db
      ? (c: Context) => resolveDbUser(db, betterAuth, c)
      : createMemoryAuthResolver(getMem());
  const requireAuth = createRequireAuth(authResolver);

  const resolveMeAfterSwitch = async (c: Context<AuthEnv>) => {
    const res = await authResolver(c);
    if (!res.ok) return respondError(c, res.error);
    c.set("authUser", res.data);
    return meResponse(c);
  };

  const api = new Hono<AuthEnv>()
    .use("*", requireAuth)
    .use("*", tenantContextMiddleware())
    .use("*", async (c, next) => {
      await next();
      c.header("Cache-Control", "no-store");
    })
    .route("/records", createRecordsRoutes(recordsService))
    .route("/users", createUsersRoutes(usersService))
    .route("/groups", createGroupsRoutes(groupsService))
    .route("/rbac", createRbacRoutes(rbacService))
    .route("/profile", createProfileRoutes(profileService))
    .route("/audit", createAuditRoutes(auditService))
    .route("/settings", createSettingsRoutes(settingsService))
    .route("/navigation", createNavigationRoutes(navigationService))
    .route("/notifications", createNotificationsRoutes(notifService))
    .route(
      "/workspaces",
      createWorkspacesRoutes(workspacesService, resolveMeAfterSwitch),
    )
    .route("/approvals", createApprovalsRoutes(approvalsService))
    .route("/webhooks", createWebhooksRoutes(webhooksService))
    .route("/analytics", createAnalyticsRoutes(analyticsService));
  // @strut:gen:api-modules

  const healthProbe: HealthProbe | undefined =
    deps.healthProbe ??
    (db
      ? async () => {
          await db.execute(sql`SELECT 1`);
          return true;
        }
      : undefined);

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
    .get("/api/settings/public", async (c) => {
      c.header("Cache-Control", "public, max-age=30");
      return c.json({
        appName: deps.publicBrandName ?? "Strut Stack",
        tagline: "Multi-tenant enterprise admin stack",
        allowPublicSignUp: true,
        glassIntensity: "liquid",
        maintenanceMode: false,
      });
    })
    .get("/api/auth/me", requireAuth, (c) => {
      c.header("Cache-Control", "no-store");
      return meResponse(c);
    });

  if (betterAuth) {
    baseApp.all("/api/auth/*", (c) => betterAuth.handler(c.req.raw));
  } else {
    baseApp.route(
      "/api/auth",
      createMemoryAuthRoutes(getMem(), env.WEB_ORIGIN),
    );
  }

  return baseApp
    .get("/api/me", requireAuth, (c) => {
      c.header("Cache-Control", "no-store");
      return meResponse(c);
    })
    .route("/api", api);
}

export type AppType = ReturnType<typeof createApp>;

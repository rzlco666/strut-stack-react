import { createDb } from "@strut/db";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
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
}

function meResponse(c: Context<AuthEnv>) {
  const u = c.get("authUser");
  return c.json({
    user: { id: u.id, name: u.name, email: u.email, status: u.status },
    roles: u.roles,
    groups: u.groups,
    permissions: u.permissions,
  });
}

export function createApp(deps: AppDeps = {}) {
  const env: ApiEnv =
    deps.env ??
    (deps.store
      ? {
          NODE_ENV: "test",
          USE_MEMORY_REPO: true,
          PORT: 3001,
          WEB_ORIGIN: "http://localhost:5173",
        }
      : parseEnv(process.env));
  const db =
    env.USE_MEMORY_REPO || !env.DATABASE_URL
      ? null
      : createDb(env.DATABASE_URL);
  const store = db ? null : (deps.store ?? new MemoryStore());
  const betterAuth =
    db && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
      ? createBetterAuth(
          db,
          env.BETTER_AUTH_SECRET,
          env.BETTER_AUTH_URL,
          env.WEB_ORIGIN,
        )
      : null;

  if (!db && !store) {
    throw new Error("FATAL: Neither Postgres db nor MemoryStore is available");
  }
  const mem = store as MemoryStore;

  const auditService = new AuditService(
    db ? new DrizzleAuditRepository(db) : new MemoryAuditRepository(mem),
  );
  const notifService = new NotificationsService(
    db
      ? new DrizzleNotificationsRepository(db)
      : new MemoryNotificationsRepository(mem),
  );
  const recordsService = new RecordsService(
    db ? new DrizzleRecordsRepository(db) : new MemoryRecordsRepository(mem),
    auditService,
    notifService,
  );
  const groupsRepo = db
    ? new DrizzleGroupsRepository(db)
    : new MemoryGroupsRepository(mem);
  const rbacRepo = db
    ? new DrizzleRbacRepository(db)
    : new MemoryRbacRepository(mem);
  const usersService = new UsersService(
    db ? new DrizzleUsersRepository(db) : new MemoryUsersRepository(mem),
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
  const profileService = new ProfileService(
    db ? new DrizzleProfileRepository(db) : new MemoryProfileRepository(mem),
  );
  const settingsService = new SettingsService(
    db ? new DrizzleSettingsRepository(db) : new MemorySettingsRepository(mem),
    auditService,
    rbacRepo,
  );
  const workspacesService = new WorkspacesService(
    db
      ? new DrizzleWorkspacesRepository(db)
      : new MemoryWorkspacesRepository(mem),
    auditService,
  );
  const approvalsService = new ApprovalsService(
    db
      ? new DrizzleApprovalsRepository(db)
      : new MemoryApprovalsRepository(mem),
    auditService,
    notifService,
  );
  const webhooksService = new WebhooksService(
    db ? new DrizzleWebhooksRepository(db) : new MemoryWebhooksRepository(mem),
    auditService,
    env.USE_MEMORY_REPO || env.NODE_ENV === "test",
  );
  const analyticsService = new AnalyticsService(
    db
      ? new DrizzleAnalyticsRepository(db)
      : new MemoryAnalyticsRepository(mem),
  );

  const requireAuth = createRequireAuth(
    betterAuth && db
      ? (c) => resolveDbUser(db, betterAuth, c)
      : createMemoryAuthResolver(mem),
  );

  const app = new Hono<AuthEnv>();
  app.onError(handleApiError);
  app.use("*", secureHeaders());
  app.use("*", createCorsMiddleware(env.WEB_ORIGIN));
  app.use(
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
  );
  app.use(
    "/api/*",
    createCsrfOriginGuard(env.WEB_ORIGIN, env.NODE_ENV === "production"),
  );

  app.get("/api/health", (c) =>
    c.json({ status: "ok", timestamp: new Date().toISOString() }),
  );

  app.get("/api/settings/public", async (c) => {
    const s = await settingsService.get();
    c.header("Cache-Control", "public, max-age=30");
    return c.json({
      appName: s.appName,
      tagline: s.tagline,
      allowPublicSignUp: s.allowPublicSignUp,
      glassIntensity: s.glassIntensity,
      maintenanceMode: s.maintenanceMode,
    });
  });

  app.get("/api/auth/me", requireAuth, (c) => {
    c.header("Cache-Control", "no-store");
    return meResponse(c);
  });

  if (betterAuth) {
    app.all("/api/auth/*", (c) => betterAuth.handler(c.req.raw));
  } else {
    app.route("/api/auth", createMemoryAuthRoutes(mem, env.WEB_ORIGIN));
  }

  app.get("/api/me", requireAuth, (c) => {
    c.header("Cache-Control", "no-store");
    return meResponse(c);
  });

  const api = new Hono<AuthEnv>();
  api.use("*", requireAuth);
  api.use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  api.route("/records", createRecordsRoutes(recordsService));
  api.route("/users", createUsersRoutes(usersService));
  api.route("/groups", createGroupsRoutes(groupsService));
  api.route("/rbac", createRbacRoutes(rbacService));
  api.route("/profile", createProfileRoutes(profileService));
  api.route("/audit", createAuditRoutes(auditService));
  api.route("/settings", createSettingsRoutes(settingsService));
  api.route("/notifications", createNotificationsRoutes(notifService));
  api.route("/workspaces", createWorkspacesRoutes(workspacesService));
  api.route("/approvals", createApprovalsRoutes(approvalsService));
  api.route("/webhooks", createWebhooksRoutes(webhooksService));
  api.route("/analytics", createAnalyticsRoutes(analyticsService));
  // @strut:gen:api-modules

  app.route("/api", api);
  return app;
}

export type AppType = ReturnType<typeof createApp>;

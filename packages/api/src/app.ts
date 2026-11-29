import { createDb } from "@strut/db";
import { Hono } from "hono";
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
import { createAnalyticsRoutes } from "./modules/analytics/analytics.routes";
import { createApprovalsRoutes } from "./modules/approvals/approvals.routes";
import { AuditService } from "./modules/audit/application/audit.service";
import { DrizzleAuditRepository } from "./modules/audit/infrastructure/audit.drizzle";
import { MemoryAuditRepository } from "./modules/audit/infrastructure/audit.memory";
import { createAuditRoutes } from "./modules/audit/presentation/audit.routes";
import { DrizzleGroupsRepository } from "./modules/groups/infrastructure/groups.drizzle";
import { MemoryGroupsRepository } from "./modules/groups/infrastructure/groups.memory";
import { createGroupsRoutes } from "./modules/groups/presentation/groups.routes";
import { NotificationsService } from "./modules/notifications/application/notifications.service";
import { DrizzleNotificationsRepository } from "./modules/notifications/infrastructure/notifications.drizzle";
import { MemoryNotificationsRepository } from "./modules/notifications/infrastructure/notifications.memory";
import { createNotificationsRoutes } from "./modules/notifications/presentation/notifications.routes";
import { DrizzleProfileRepository } from "./modules/profile/infrastructure/profile.drizzle";
import { MemoryProfileRepository } from "./modules/profile/infrastructure/profile.memory";
import { createProfileRoutes } from "./modules/profile/presentation/profile.routes";
import { DrizzleRbacRepository } from "./modules/rbac/infrastructure/rbac.drizzle";
import { MemoryRbacRepository } from "./modules/rbac/infrastructure/rbac.memory";
import { createRbacRoutes } from "./modules/rbac/presentation/rbac.routes";
import { RecordsService } from "./modules/records/application/records.service";
import { DrizzleRecordsRepository } from "./modules/records/infrastructure/records.drizzle";
import { MemoryRecordsRepository } from "./modules/records/infrastructure/records.memory";
import { createRecordsRoutes } from "./modules/records/presentation/records.routes";
import {
  DrizzleSettingsRepository,
  MemorySettingsRepository,
} from "./modules/settings/infrastructure/settings.repo";
import { createSettingsRoutes } from "./modules/settings/presentation/settings.routes";
import { UsersService } from "./modules/users/application/users.service";
import { DrizzleUsersRepository } from "./modules/users/infrastructure/users.drizzle";
import { MemoryUsersRepository } from "./modules/users/infrastructure/users.memory";
import { createUsersRoutes } from "./modules/users/presentation/users.routes";
import { createWebhooksRoutes } from "./modules/webhooks/webhooks.routes";
import { createWorkspacesRoutes } from "./modules/workspaces/workspaces.routes";
import { MemoryStore } from "./shared/memory-store";

export interface AppDeps {
  env?: ApiEnv;
  store?: MemoryStore;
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
  const store = deps.store ?? new MemoryStore();

  const db =
    env.USE_MEMORY_REPO || !env.DATABASE_URL
      ? null
      : createDb(env.DATABASE_URL);
  const betterAuth =
    db && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
      ? createBetterAuth(
          db,
          env.BETTER_AUTH_SECRET,
          env.BETTER_AUTH_URL,
          env.WEB_ORIGIN,
        )
      : null;

  const auditRepo = db
    ? new DrizzleAuditRepository(db)
    : new MemoryAuditRepository(store);
  const auditService = new AuditService(auditRepo);

  const notifRepo = db
    ? new DrizzleNotificationsRepository(db)
    : new MemoryNotificationsRepository(store);
  const notifService = new NotificationsService(notifRepo);

  const recordsRepo = db
    ? new DrizzleRecordsRepository(db)
    : new MemoryRecordsRepository(store);
  const recordsService = new RecordsService(
    recordsRepo,
    auditService,
    notifService,
  );

  const groupsRepo = db
    ? new DrizzleGroupsRepository(db)
    : new MemoryGroupsRepository(store);
  const rbacRepo = db
    ? new DrizzleRbacRepository(db)
    : new MemoryRbacRepository(store);
  const usersService = new UsersService(
    db ? new DrizzleUsersRepository(db) : new MemoryUsersRepository(store),
    auditService,
    notifService,
    rbacRepo,
    groupsRepo,
  );
  const profileRepo = db
    ? new DrizzleProfileRepository(db)
    : new MemoryProfileRepository(store);
  const settingsRepo = db
    ? new DrizzleSettingsRepository(db)
    : new MemorySettingsRepository(store);

  const requireAuth = createRequireAuth(
    betterAuth && db
      ? (c) => resolveDbUser(db, betterAuth, c)
      : createMemoryAuthResolver(store),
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
    const s = await settingsRepo.get();
    return c.json({
      appName: s.appName,
      tagline: s.tagline,
      allowPublicSignUp: s.allowPublicSignUp,
      glassIntensity: s.glassIntensity,
      maintenanceMode: s.maintenanceMode,
    });
  });

  app.get("/api/auth/me", requireAuth, (c) => {
    const u = c.get("authUser");
    return c.json({
      user: { id: u.id, name: u.name, email: u.email, status: u.status },
      roles: u.roles,
      groups: u.groups,
      permissions: u.permissions,
    });
  });

  if (betterAuth) {
    app.all("/api/auth/*", (c) => betterAuth.handler(c.req.raw));
  } else {
    app.route("/api/auth", createMemoryAuthRoutes(store, env.WEB_ORIGIN));
  }

  app.get("/api/me", requireAuth, (c) => {
    const u = c.get("authUser");
    return c.json({
      user: { id: u.id, name: u.name, email: u.email, status: u.status },
      roles: u.roles,
      groups: u.groups,
      permissions: u.permissions,
    });
  });

  const api = new Hono<AuthEnv>();
  api.use("*", requireAuth);
  api.route("/records", createRecordsRoutes(recordsService));
  api.route("/users", createUsersRoutes(usersService));
  api.route(
    "/groups",
    createGroupsRoutes(groupsRepo, auditService, notifService, rbacRepo),
  );
  api.route("/rbac", createRbacRoutes(rbacRepo, auditService, store));
  api.route("/profile", createProfileRoutes(profileRepo));
  api.route("/audit", createAuditRoutes(auditService));
  api.route(
    "/settings",
    createSettingsRoutes(settingsRepo, auditService, rbacRepo),
  );
  api.route("/notifications", createNotificationsRoutes(notifService));
  api.route("/workspaces", createWorkspacesRoutes(store, db, auditService));
  api.route(
    "/approvals",
    createApprovalsRoutes(store, db, auditService, notifService),
  );
  api.route("/webhooks", createWebhooksRoutes(store, db, auditService));
  api.route("/analytics", createAnalyticsRoutes(store));
  // @strut:gen:api-modules

  app.route("/api", api);
  return app;
}

export type AppType = ReturnType<typeof createApp>;

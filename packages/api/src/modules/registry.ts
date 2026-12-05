import type { StrutModule, StrutModuleContext } from "../kernel/module";
import { AnalyticsService } from "./analytics/application/analytics.service";
import { DrizzleAnalyticsRepository } from "./analytics/infrastructure/analytics.drizzle";
import { MemoryAnalyticsRepository } from "./analytics/infrastructure/analytics.memory";
import { createAnalyticsRoutes } from "./analytics/presentation/analytics.routes";
import { ApprovalsService } from "./approvals/application/approvals.service";
import { DrizzleApprovalsRepository } from "./approvals/infrastructure/approvals.drizzle";
import { MemoryApprovalsRepository } from "./approvals/infrastructure/approvals.memory";
import { createApprovalsRoutes } from "./approvals/presentation/approvals.routes";
import { AuditService } from "./audit/application/audit.service";
import { DrizzleAuditRepository } from "./audit/infrastructure/audit.drizzle";
import { MemoryAuditRepository } from "./audit/infrastructure/audit.memory";
import { createAuditRoutes } from "./audit/presentation/audit.routes";
import { GroupsService } from "./groups/application/groups.service";
import { DrizzleGroupsRepository } from "./groups/infrastructure/groups.drizzle";
import { MemoryGroupsRepository } from "./groups/infrastructure/groups.memory";
import { createGroupsRoutes } from "./groups/presentation/groups.routes";
import { NavigationService } from "./navigation/application/navigation.service";
import { DrizzleNavigationRepository } from "./navigation/infrastructure/navigation.drizzle";
import { MemoryNavigationRepository } from "./navigation/infrastructure/navigation.memory";
import { createNavigationRoutes } from "./navigation/presentation/navigation.routes";
import { NotificationsService } from "./notifications/application/notifications.service";
import { DrizzleNotificationsRepository } from "./notifications/infrastructure/notifications.drizzle";
import { MemoryNotificationsRepository } from "./notifications/infrastructure/notifications.memory";
import { createNotificationsRoutes } from "./notifications/presentation/notifications.routes";
import { ProfileService } from "./profile/application/profile.service";
import { DrizzleProfileRepository } from "./profile/infrastructure/profile.drizzle";
import { MemoryProfileRepository } from "./profile/infrastructure/profile.memory";
import { createProfileRoutes } from "./profile/presentation/profile.routes";
import { RbacService } from "./rbac/application/rbac.service";
import { DrizzleRbacRepository } from "./rbac/infrastructure/rbac.drizzle";
import { MemoryRbacRepository } from "./rbac/infrastructure/rbac.memory";
import { createRbacRoutes } from "./rbac/presentation/rbac.routes";
import { RecordsService } from "./records/application/records.service";
import { DrizzleRecordsRepository } from "./records/infrastructure/records.drizzle";
import { MemoryRecordsRepository } from "./records/infrastructure/records.memory";
import { createRecordsRoutes } from "./records/presentation/records.routes";
import { SettingsService } from "./settings/application/settings.service";
import {
  DrizzleSettingsRepository,
  MemorySettingsRepository,
} from "./settings/infrastructure/settings.repo";
import { createSettingsRoutes } from "./settings/presentation/settings.routes";
import { UsersService } from "./users/application/users.service";
import { DrizzleUsersRepository } from "./users/infrastructure/users.drizzle";
import { MemoryUsersRepository } from "./users/infrastructure/users.memory";
import { createUsersRoutes } from "./users/presentation/users.routes";
import { WebhooksService } from "./webhooks/application/webhooks.service";
import { DrizzleWebhooksRepository } from "./webhooks/infrastructure/webhooks.drizzle";
import { MemoryWebhooksRepository } from "./webhooks/infrastructure/webhooks.memory";
import { createWebhooksRoutes } from "./webhooks/presentation/webhooks.routes";
import { WorkspacesService } from "./workspaces/application/workspaces.service";
import { DrizzleWorkspacesRepository } from "./workspaces/infrastructure/workspaces.drizzle";
import { MemoryWorkspacesRepository } from "./workspaces/infrastructure/workspaces.memory";
import { createWorkspacesRoutes } from "./workspaces/presentation/workspaces.routes";

export const coreAdminModuleIds = [
  "users",
  "groups",
  "rbac",
  "workspaces",
  "audit",
  "notifications",
  "settings",
  "profile",
  "navigation",
] as const;

export const enterpriseModuleIds = [
  "records",
  "approvals",
  "webhooks",
  "analytics",
] as const;

export type CoreAdminModuleId = (typeof coreAdminModuleIds)[number];
export type EnterpriseModuleId = (typeof enterpriseModuleIds)[number];
export type StandardModuleId = CoreAdminModuleId | EnterpriseModuleId;

export interface ModuleDescriptor {
  readonly id: StandardModuleId;
  readonly basePath: string;
  readonly tier: "core" | "enterprise";
  readonly permissions: readonly string[];
}

export const STANDARD_MODULE_DESCRIPTORS: Readonly<
  Record<StandardModuleId, ModuleDescriptor>
> = {
  users: {
    id: "users",
    basePath: "/users",
    tier: "core",
    permissions: ["users:read", "users:create", "users:update", "users:manage"],
  },
  groups: {
    id: "groups",
    basePath: "/groups",
    tier: "core",
    permissions: ["groups:read", "groups:manage"],
  },
  rbac: {
    id: "rbac",
    basePath: "/rbac",
    tier: "core",
    permissions: ["rbac:read", "rbac:manage"],
  },
  workspaces: {
    id: "workspaces",
    basePath: "/workspaces",
    tier: "core",
    permissions: ["workspaces:read", "workspaces:manage"],
  },
  audit: {
    id: "audit",
    basePath: "/audit",
    tier: "core",
    permissions: ["audit:read"],
  },
  notifications: {
    id: "notifications",
    basePath: "/notifications",
    tier: "core",
    permissions: ["notifications:read", "notifications:manage"],
  },
  settings: {
    id: "settings",
    basePath: "/settings",
    tier: "core",
    permissions: ["settings:read", "settings:manage"],
  },
  profile: {
    id: "profile",
    basePath: "/profile",
    tier: "core",
    permissions: ["profile:manage"],
  },
  navigation: {
    id: "navigation",
    basePath: "/navigation",
    tier: "core",
    permissions: ["navigation:read", "navigation:manage"],
  },
  records: {
    id: "records",
    basePath: "/records",
    tier: "enterprise",
    permissions: [
      "records:read",
      "records:create",
      "records:update",
      "records:delete",
    ],
  },
  approvals: {
    id: "approvals",
    basePath: "/approvals",
    tier: "enterprise",
    permissions: ["approvals:read", "approvals:create", "approvals:decide"],
  },
  webhooks: {
    id: "webhooks",
    basePath: "/webhooks",
    tier: "enterprise",
    permissions: ["webhooks:read", "webhooks:manage"],
  },
  analytics: {
    id: "analytics",
    basePath: "/analytics",
    tier: "enterprise",
    permissions: ["analytics:read"],
  },
};

export interface ComposeModulesOptions {
  exclude?: readonly string[];
}

export function composeModules(
  defaults: readonly StrutModule[],
  overrides: readonly StrutModule[] = [],
  options: ComposeModulesOptions = {},
): StrutModule[] {
  const excluded = new Set(options.exclude ?? []);
  const ordered: StrutModule[] = [];
  const indexById = new Map<string, number>();

  const upsert = (mod: StrutModule) => {
    if (excluded.has(mod.id)) return;
    const existingIdx = indexById.get(mod.id);
    if (existingIdx !== undefined) {
      ordered[existingIdx] = mod;
    } else {
      indexById.set(mod.id, ordered.length);
      ordered.push(mod);
    }
  };

  for (const mod of defaults) upsert(mod);
  for (const mod of overrides) upsert(mod);
  return ordered;
}

interface SharedServicesBundle {
  auditService: AuditService;
  profileService: ProfileService;
  notifService: NotificationsService;
  webhooksService: WebhooksService;
  recordsService: RecordsService;
  usersService: UsersService;
  groupsService: GroupsService;
  rbacService: RbacService;
  settingsService: SettingsService;
  navigationService: NavigationService;
  workspacesService: WorkspacesService;
  approvalsService: ApprovalsService;
  analyticsService: AnalyticsService;
}

function buildSharedServices(ctx: StrutModuleContext): SharedServicesBundle {
  const { db, store, env, ports } = ctx;
  const auditService = new AuditService(
    db ? new DrizzleAuditRepository(db) : new MemoryAuditRepository(store),
  );
  const profileRepo = db
    ? new DrizzleProfileRepository(db)
    : new MemoryProfileRepository(store);
  const notifService = new NotificationsService(
    db
      ? new DrizzleNotificationsRepository(db)
      : new MemoryNotificationsRepository(store),
    profileRepo,
  );
  const webhooksService = new WebhooksService(
    db
      ? new DrizzleWebhooksRepository(db)
      : new MemoryWebhooksRepository(store),
    auditService,
    env.USE_MEMORY_REPO || env.NODE_ENV === "test",
    ports.queue,
  );
  const recordsRepo = db
    ? new DrizzleRecordsRepository(db)
    : new MemoryRecordsRepository(store);
  const recordsService = new RecordsService(
    recordsRepo,
    auditService,
    notifService,
    webhooksService,
  );
  const groupsRepo = db
    ? new DrizzleGroupsRepository(db)
    : new MemoryGroupsRepository(store);
  const rbacRepo = db
    ? new DrizzleRbacRepository(db)
    : new MemoryRbacRepository(store);
  const usersRepo = db
    ? new DrizzleUsersRepository(db)
    : new MemoryUsersRepository(store);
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
      : new MemorySettingsRepository(store),
    auditService,
    rbacRepo,
  );
  const navigationService = new NavigationService(
    db
      ? new DrizzleNavigationRepository(db)
      : new MemoryNavigationRepository(store),
    auditService,
  );
  const workspacesService = new WorkspacesService(
    db
      ? new DrizzleWorkspacesRepository(db)
      : new MemoryWorkspacesRepository(store),
    auditService,
  );
  const approvalsService = new ApprovalsService(
    db
      ? new DrizzleApprovalsRepository(db)
      : new MemoryApprovalsRepository(store),
    auditService,
    notifService,
    usersRepo,
    recordsRepo,
    webhooksService,
  );
  const analyticsService = new AnalyticsService(
    db
      ? new DrizzleAnalyticsRepository(db)
      : new MemoryAnalyticsRepository(store),
  );

  return {
    auditService,
    profileService,
    notifService,
    webhooksService,
    recordsService,
    usersService,
    groupsService,
    rbacService,
    settingsService,
    navigationService,
    workspacesService,
    approvalsService,
    analyticsService,
  };
}

export interface StandardModuleRegistryOptions {
  include?: readonly StandardModuleId[];
  exclude?: readonly StandardModuleId[];
}

export function createStandardModuleRegistry(
  options: StandardModuleRegistryOptions = {},
): StrutModule[] {
  const cache = new WeakMap<StrutModuleContext, SharedServicesBundle>();
  const getBundle = (ctx: StrutModuleContext): SharedServicesBundle => {
    const existing = cache.get(ctx);
    if (existing) return existing;
    const created = buildSharedServices(ctx);
    cache.set(ctx, created);
    return created;
  };

  const allIds: readonly StandardModuleId[] = [
    ...coreAdminModuleIds,
    ...enterpriseModuleIds,
  ];
  const includeSet = options.include ? new Set(options.include) : null;
  const excludeSet = new Set(options.exclude ?? []);

  const selectedIds = allIds.filter(
    (id) => (includeSet === null || includeSet.has(id)) && !excludeSet.has(id),
  );

  const createModule = (id: StandardModuleId): StrutModule => {
    const descriptor = STANDARD_MODULE_DESCRIPTORS[id];
    return {
      id: descriptor.id,
      basePath: descriptor.basePath,
      permissions: descriptor.permissions,
      register: (app, ctx) => {
        const s = getBundle(ctx);
        switch (id) {
          case "users":
            app.route("/", createUsersRoutes(s.usersService));
            return;
          case "groups":
            app.route("/", createGroupsRoutes(s.groupsService));
            return;
          case "rbac":
            app.route("/", createRbacRoutes(s.rbacService));
            return;
          case "workspaces":
            app.route(
              "/",
              createWorkspacesRoutes(
                s.workspacesService,
                ctx.resolveMeAfterSwitch,
              ),
            );
            return;
          case "audit":
            app.route("/", createAuditRoutes(s.auditService));
            return;
          case "notifications":
            app.route("/", createNotificationsRoutes(s.notifService));
            return;
          case "settings":
            app.route("/", createSettingsRoutes(s.settingsService));
            return;
          case "profile":
            app.route("/", createProfileRoutes(s.profileService));
            return;
          case "navigation":
            app.route("/", createNavigationRoutes(s.navigationService));
            return;
          case "records":
            app.route("/", createRecordsRoutes(s.recordsService));
            return;
          case "approvals":
            app.route("/", createApprovalsRoutes(s.approvalsService));
            return;
          case "webhooks":
            app.route("/", createWebhooksRoutes(s.webhooksService));
            return;
          case "analytics":
            app.route("/", createAnalyticsRoutes(s.analyticsService));
            return;
          default: {
            const exhaustive: never = id;
            throw new Error(`Unhandled module id: ${String(exhaustive)}`);
          }
        }
      },
    };
  };

  return selectedIds.map(createModule);
}

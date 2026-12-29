import { parseApprovalDecisionPoliciesEnv } from "@strut/core";
import type { StrutModule, StrutModuleContext } from "../kernel/module";
import { AnalyticsService } from "./analytics/application/analytics.service";
import { DrizzleAnalyticsRepository } from "./analytics/infrastructure/analytics.drizzle";
import { createAnalyticsRoutes } from "./analytics/presentation/analytics.routes";
import { ApprovalsService } from "./approvals/application/approvals.service";
import { DrizzleApprovalsRepository } from "./approvals/infrastructure/approvals.drizzle";
import { createApprovalsRoutes } from "./approvals/presentation/approvals.routes";
import { AuditService } from "./audit/application/audit.service";
import { DrizzleAuditRepository } from "./audit/infrastructure/audit.drizzle";
import { createAuditRoutes } from "./audit/presentation/audit.routes";
import { GroupsService } from "./groups/application/groups.service";
import { DrizzleGroupsRepository } from "./groups/infrastructure/groups.drizzle";
import { createGroupsRoutes } from "./groups/presentation/groups.routes";
import { NavigationService } from "./navigation/application/navigation.service";
import { DrizzleNavigationRepository } from "./navigation/infrastructure/navigation.drizzle";
import { createNavigationRoutes } from "./navigation/presentation/navigation.routes";
import { NotificationsService } from "./notifications/application/notifications.service";
import { DrizzleNotificationsRepository } from "./notifications/infrastructure/notifications.drizzle";
import { createNotificationsRoutes } from "./notifications/presentation/notifications.routes";
import { ProfileService } from "./profile/application/profile.service";
import { DrizzleProfileRepository } from "./profile/infrastructure/profile.drizzle";
import { createProfileRoutes } from "./profile/presentation/profile.routes";
import { RbacService } from "./rbac/application/rbac.service";
import { DrizzleRbacRepository } from "./rbac/infrastructure/rbac.drizzle";
import { createRbacRoutes } from "./rbac/presentation/rbac.routes";
import { RecordsService } from "./records/application/records.service";
import { DrizzleRecordsRepository } from "./records/infrastructure/records.drizzle";
import { createRecordsRoutes } from "./records/presentation/records.routes";
import { SettingsService } from "./settings/application/settings.service";
import { DrizzleSettingsRepository } from "./settings/infrastructure/settings.repo";
import { createSettingsRoutes } from "./settings/presentation/settings.routes";
import { UsersService } from "./users/application/users.service";
import { DrizzleUsersRepository } from "./users/infrastructure/users.drizzle";
import { createUsersRoutes } from "./users/presentation/users.routes";
import { WebhooksService } from "./webhooks/application/webhooks.service";
import { DrizzleWebhooksRepository } from "./webhooks/infrastructure/webhooks.drizzle";
import { createWebhooksRoutes } from "./webhooks/presentation/webhooks.routes";
import { WorkspacesService } from "./workspaces/application/workspaces.service";
import { DrizzleWorkspacesRepository } from "./workspaces/infrastructure/workspaces.drizzle";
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

const enterpriseIdSet = new Set<string>(enterpriseModuleIds);

function moduleDescriptor(
  id: StandardModuleId,
  permissions: readonly string[],
): ModuleDescriptor {
  return {
    id,
    basePath: `/${id}`,
    tier: enterpriseIdSet.has(id) ? "enterprise" : "core",
    permissions,
  };
}

const STANDARD_MODULE_PERMISSIONS = {
  users: ["users:read", "users:create", "users:update", "users:manage"],
  groups: ["groups:read", "groups:manage"],
  rbac: ["rbac:read", "rbac:manage"],
  workspaces: ["workspaces:read", "workspaces:manage"],
  audit: ["audit:read"],
  notifications: ["notifications:read", "notifications:manage"],
  settings: ["settings:read", "settings:manage"],
  profile: ["profile:manage"],
  navigation: ["navigation:read", "navigation:manage"],
  records: [
    "records:read",
    "records:create",
    "records:update",
    "records:delete",
  ],
  approvals: ["approvals:read", "approvals:create", "approvals:decide"],
  webhooks: ["webhooks:read", "webhooks:manage"],
  analytics: ["analytics:read"],
} as const satisfies Record<StandardModuleId, readonly string[]>;

export const STANDARD_MODULE_DESCRIPTORS: Readonly<
  Record<StandardModuleId, ModuleDescriptor>
> = Object.fromEntries(
  Object.entries(STANDARD_MODULE_PERMISSIONS).map(([id, permissions]) => [
    id,
    moduleDescriptor(id as StandardModuleId, permissions),
  ]),
) as Record<StandardModuleId, ModuleDescriptor>;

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

function buildSharedServices(ctx: StrutModuleContext) {
  const { db, env, ports } = ctx;
  if (!db) {
    throw new Error(
      "Strut API modules require a database connection (Postgres or PGlite)",
    );
  }
  const auditService = new AuditService(new DrizzleAuditRepository(db));
  const profileRepo = new DrizzleProfileRepository(db);
  const notifService = new NotificationsService(
    new DrizzleNotificationsRepository(db),
    profileRepo,
  );
  const syncWebhookDeliveries = env.NODE_ENV === "test";
  const webhooksService = new WebhooksService(
    new DrizzleWebhooksRepository(db),
    auditService,
    syncWebhookDeliveries,
    ports.queue,
  );
  const recordsRepo = new DrizzleRecordsRepository(db);
  const recordsService = new RecordsService(
    recordsRepo,
    auditService,
    notifService,
    webhooksService,
  );
  const workspacesRepo = new DrizzleWorkspacesRepository(db);
  const groupsRepo = new DrizzleGroupsRepository(db);
  const rbacRepo = new DrizzleRbacRepository(db);
  const usersRepo = new DrizzleUsersRepository(db);
  const usersService = new UsersService(
    usersRepo,
    auditService,
    notifService,
    rbacRepo,
    groupsRepo,
    workspacesRepo,
    db,
  );
  const groupsService = new GroupsService(
    groupsRepo,
    auditService,
    notifService,
    rbacRepo,
    usersRepo,
    workspacesRepo,
  );
  const settingsRepo = new DrizzleSettingsRepository(db);
  const rbacService = new RbacService(
    rbacRepo,
    auditService,
    workspacesRepo,
    settingsRepo,
  );
  const profileService = new ProfileService(profileRepo, db);
  const settingsService = new SettingsService(
    settingsRepo,
    auditService,
    rbacRepo,
    workspacesRepo,
    db,
  );
  const navigationService = new NavigationService(
    new DrizzleNavigationRepository(db),
    auditService,
  );
  const workspacesService = new WorkspacesService(workspacesRepo, auditService);
  const approvalsService = new ApprovalsService(
    new DrizzleApprovalsRepository(db),
    auditService,
    notifService,
    usersRepo,
    webhooksService,
    rbacRepo,
    parseApprovalDecisionPoliciesEnv(process.env.APPROVAL_DECISION_POLICIES),
  );
  const analyticsService = new AnalyticsService(
    new DrizzleAnalyticsRepository(db),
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

type SharedServicesBundle = ReturnType<typeof buildSharedServices>;
type ModuleRegisterApp = Parameters<StrutModule["register"]>[0];

const bindStandardModuleRoutes: Record<
  StandardModuleId,
  (
    app: ModuleRegisterApp,
    s: SharedServicesBundle,
    ctx: StrutModuleContext,
  ) => void
> = {
  users: (app, s) => app.route("/", createUsersRoutes(s.usersService)),
  groups: (app, s) => app.route("/", createGroupsRoutes(s.groupsService)),
  rbac: (app, s) => app.route("/", createRbacRoutes(s.rbacService)),
  workspaces: (app, s, ctx) =>
    app.route(
      "/",
      createWorkspacesRoutes(s.workspacesService, ctx.resolveMeAfterSwitch),
    ),
  audit: (app, s) => app.route("/", createAuditRoutes(s.auditService)),
  notifications: (app, s) =>
    app.route("/", createNotificationsRoutes(s.notifService)),
  settings: (app, s) => app.route("/", createSettingsRoutes(s.settingsService)),
  profile: (app, s) => app.route("/", createProfileRoutes(s.profileService)),
  navigation: (app, s) =>
    app.route("/", createNavigationRoutes(s.navigationService)),
  records: (app, s) => app.route("/", createRecordsRoutes(s.recordsService)),
  approvals: (app, s) =>
    app.route("/", createApprovalsRoutes(s.approvalsService)),
  webhooks: (app, s) => app.route("/", createWebhooksRoutes(s.webhooksService)),
  analytics: (app, s) =>
    app.route("/", createAnalyticsRoutes(s.analyticsService)),
};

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
        bindStandardModuleRoutes[id](app, getBundle(ctx), ctx);
      },
    };
  };

  return selectedIds.map(createModule);
}

import { createAdminPageRegistry } from "../registry";
import {
  ADMIN_PAGE_KEYS,
  type AdminPageComponent,
  type AdminPageKey,
  type AdminPageRegistry,
} from "../types";
import { AnalyticsPage } from "./AnalyticsPage";
import { ApprovalsPage } from "./ApprovalsPage";
import { AuditPage } from "./AuditPage";
import { createStubAdminPageComponent } from "./admin-page-stub";
import { GroupsPage } from "./GroupsPage";
import { NotificationsPage } from "./NotificationsPage";
import { OverviewPage } from "./OverviewPage";
import { ProfilePage } from "./ProfilePage";
import { RbacPage } from "./RbacPage";
import { SettingsPage } from "./SettingsPage";
import { UsersPage } from "./UsersPage";
import { WebhooksPage } from "./WebhooksPage";
import { WorkspacesPage } from "./WorkspacesPage";

const REFERENCE_PAGES: Partial<Record<AdminPageKey, AdminPageComponent>> = {
  overview: OverviewPage,
  users: UsersPage,
  groups: GroupsPage,
  rbac: RbacPage,
  workspaces: WorkspacesPage,
  audit: AuditPage,
  notifications: NotificationsPage,
  settings: SettingsPage,
  profile: ProfilePage,
  approvals: ApprovalsPage,
  webhooks: WebhooksPage,
  analytics: AnalyticsPage,
};

export function createReferenceAdminPageRegistry(): AdminPageRegistry {
  const pages = Object.fromEntries(
    ADMIN_PAGE_KEYS.map((key) => [
      key,
      REFERENCE_PAGES[key] ?? createStubAdminPageComponent(key),
    ]),
  ) as Record<AdminPageKey, AdminPageComponent>;
  return createAdminPageRegistry(pages);
}

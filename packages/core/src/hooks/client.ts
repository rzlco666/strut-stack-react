import type {
  ActiveSessionDto,
  AnalyticsRange,
  ApiKeyDto,
  ApprovalItem,
  AppSettings,
  AuditLogEntry,
  AuditQuery,
  BulkRecordActionInput,
  BulkUserStatusInput,
  ChangePasswordInput,
  CreateApiKeyInput,
  CreateApiKeyResponse,
  CreateApprovalInput,
  CreateCommentInput,
  CreateGroupInput,
  CreateRecordInput,
  CreateRoleInput,
  CreateSavedViewInput,
  CreateUserInput,
  CreateWebhookInput,
  CreateWorkspaceInput,
  DecideApprovalInput,
  GroupDto,
  ImportRecordsInput,
  NavigationBundle,
  NotificationItem,
  NotificationListQuery,
  NotificationPrefs,
  OverviewAnalytics,
  PermissionDto,
  PersonalNavOverride,
  PublicAppSettings,
  RecordComment,
  RecordsListResponse,
  RecordsQuery,
  RoleDto,
  SavedView,
  StrutRecord,
  UpdateAppSettingsInput,
  UpdateGroupInput,
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
  UpdateRecordInput,
  UpdateRoleInput,
  UpdateUserInput,
  UpdateWebhookInput,
  UpdateWorkspaceInput,
  UserStatus,
  UserSummary,
  UsersQuery,
  WebhookDeliveryItem,
  WebhookEndpointItem,
  WorkspaceItem,
  WorkspaceMembershipSummary,
  WorkspaceNavConfig,
} from "../schemas";

export interface StrutMeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    status: UserStatus;
    isPlatformAdmin: boolean;
    department?: string | null;
    jobTitle?: string | null;
  };
  activeWorkspace: WorkspaceMembershipSummary;
  workspaces: WorkspaceMembershipSummary[];
  roles: { id: string; slug: string; name: string }[];
  groups: { id: string; name: string }[];
  permissions: string[];
  maintenanceMode: boolean;
}

export interface RequestOpts {
  signal?: AbortSignal | undefined;
}

export interface StrutApiClient {
  getMe(opts?: RequestOpts): Promise<StrutMeResponse>;
  listRecords(
    query: Partial<RecordsQuery>,
    opts?: RequestOpts,
  ): Promise<RecordsListResponse>;
  createRecord(input: CreateRecordInput): Promise<StrutRecord>;
  updateRecord(id: string, input: UpdateRecordInput): Promise<StrutRecord>;
  bulkRecords(input: BulkRecordActionInput): Promise<{ affected: number }>;
  listUsers(
    query: Partial<UsersQuery>,
    opts?: RequestOpts,
  ): Promise<{ items: UserSummary[]; total: number }>;
  createUser(input: CreateUserInput): Promise<UserSummary>;
  updateUser(id: string, input: UpdateUserInput): Promise<UserSummary>;
  updateUserStatus(id: string, status: UserStatus): Promise<UserSummary>;
  assignUserRoles(id: string, roleIds: string[]): Promise<UserSummary>;
  assignUserGroups(id: string, groupIds: string[]): Promise<UserSummary>;
  resetUserPassword(id: string, newPassword: string): Promise<void>;
  removeUserMembership(id: string): Promise<void>;
  listGroups(opts?: RequestOpts): Promise<GroupDto[]>;
  createGroup(input: CreateGroupInput): Promise<GroupDto>;
  updateGroup(id: string, input: UpdateGroupInput): Promise<GroupDto>;
  deleteGroup(id: string): Promise<void>;
  setGroupMembers(id: string, userIds: string[]): Promise<GroupDto>;
  setGroupRoles(id: string, roleIds: string[]): Promise<GroupDto>;
  listRbac(
    opts?: RequestOpts,
  ): Promise<{ roles: RoleDto[]; permissions: PermissionDto[] }>;
  createRole(input: CreateRoleInput): Promise<RoleDto>;
  updateRole(id: string, input: UpdateRoleInput): Promise<RoleDto>;
  updateRolePermissions(id: string, permissions: string[]): Promise<RoleDto>;
  deleteRole(id: string): Promise<void>;
  updateProfile(
    input: UpdateProfileInput,
  ): Promise<{ id: string; name: string; email: string }>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  listSessions(opts?: RequestOpts): Promise<ActiveSessionDto[]>;
  revokeSession(id: string): Promise<void>;
  listAudit(
    query: Partial<AuditQuery>,
    opts?: RequestOpts,
  ): Promise<{ items: AuditLogEntry[]; total: number }>;
  getPublicSettings(opts?: RequestOpts): Promise<PublicAppSettings>;
  getSettings(opts?: RequestOpts): Promise<AppSettings>;
  updateSettings(input: UpdateAppSettingsInput): Promise<AppSettings>;
  listNotifications(
    query?: Partial<NotificationListQuery>,
    opts?: RequestOpts,
  ): Promise<{
    items: NotificationItem[];
    total: number;
    unreadCount: number;
  }>;
  markNotificationRead(id: string): Promise<void>;
  markNotificationUnread(id: string): Promise<void>;
  archiveNotification(id: string): Promise<void>;
  snoozeNotification(
    id: string,
    preset: "1h" | "tomorrow" | "next_week",
  ): Promise<void>;
  deleteNotification(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  clearReadNotifications(): Promise<void>;
  getRecord(
    id: string,
    opts?: RequestOpts,
  ): Promise<RecordsListResponse["items"][number]>;
  getApproval(id: string, opts?: RequestOpts): Promise<ApprovalItem>;
  getAuditEntry(id: string, opts?: RequestOpts): Promise<AuditLogEntry>;
  getWebhook(id: string, opts?: RequestOpts): Promise<WebhookEndpointItem>;
  listRecordComments(
    recordId: string,
    opts?: RequestOpts,
  ): Promise<RecordComment[]>;
  createRecordComment(
    recordId: string,
    input: CreateCommentInput,
  ): Promise<RecordComment>;
  listSavedViews(opts?: RequestOpts): Promise<SavedView[]>;
  createSavedView(input: CreateSavedViewInput): Promise<SavedView>;
  deleteSavedView(id: string): Promise<void>;
  importRecords(input: ImportRecordsInput): Promise<{ imported: number }>;
  bulkUserStatus(input: BulkUserStatusInput): Promise<{ affected: number }>;
  cloneRole(id: string): Promise<RoleDto>;
  listApiKeys(opts?: RequestOpts): Promise<ApiKeyDto[]>;
  createApiKey(input: CreateApiKeyInput): Promise<CreateApiKeyResponse>;
  revokeApiKey(id: string): Promise<void>;
  revokeOtherSessions(): Promise<void>;
  getNotificationPrefs(opts?: RequestOpts): Promise<NotificationPrefs>;
  updateNotificationPrefs(
    input: UpdateNotificationPrefsInput,
  ): Promise<NotificationPrefs>;
  listWorkspaces(opts?: RequestOpts): Promise<WorkspaceItem[]>;
  switchWorkspace(workspaceId: string): Promise<StrutMeResponse>;
  createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceItem>;
  updateWorkspace(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceItem>;
  listApprovals(
    params?: {
      status?: string;
      workspaceId?: string;
    },
    opts?: RequestOpts,
  ): Promise<ApprovalItem[]>;
  createApproval(input: CreateApprovalInput): Promise<ApprovalItem>;
  decideApproval(id: string, input: DecideApprovalInput): Promise<ApprovalItem>;
  listWebhooks(
    workspaceId?: string,
    opts?: RequestOpts,
  ): Promise<WebhookEndpointItem[]>;
  createWebhook(input: CreateWebhookInput): Promise<WebhookEndpointItem>;
  updateWebhook(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<WebhookEndpointItem>;
  deleteWebhook(id: string): Promise<void>;
  rotateWebhookSecret(id: string): Promise<WebhookEndpointItem>;
  sendTestWebhook(id: string): Promise<WebhookDeliveryItem>;
  listWebhookDeliveries(
    endpointId: string,
    opts?: RequestOpts,
  ): Promise<WebhookDeliveryItem[]>;
  replayWebhookDelivery(deliveryId: string): Promise<WebhookDeliveryItem>;
  getOverviewAnalytics(
    params: {
      range: AnalyticsRange;
      workspaceId?: string;
    },
    opts?: RequestOpts,
  ): Promise<OverviewAnalytics>;
  simulateRbac(input: { userId: string; permission: string }): Promise<{
    allowed: boolean;
    permission: string;
    userId: string;
    matchedVia: string[];
    isWildcard: boolean;
  }>;
  getNavigation(opts?: RequestOpts): Promise<NavigationBundle>;
  saveWorkspaceNavigation(
    input: WorkspaceNavConfig,
  ): Promise<WorkspaceNavConfig>;
  resetWorkspaceNavigation(): Promise<WorkspaceNavConfig>;
  savePersonalNavigation(
    input: PersonalNavOverride,
  ): Promise<PersonalNavOverride>;
  resetPersonalNavigation(): Promise<{ reset: true }>;
}

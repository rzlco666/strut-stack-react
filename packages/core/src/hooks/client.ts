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
  NotificationItem,
  NotificationPrefs,
  OverviewAnalytics,
  PermissionDto,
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
} from "../schemas";

export interface StrutMeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    status: UserStatus;
    department?: string | null;
    jobTitle?: string | null;
  };
  roles: { id: string; slug: string; name: string }[];
  groups: { id: string; name: string }[];
  permissions: string[];
}

export interface StrutApiClient {
  getMe(): Promise<StrutMeResponse>;
  listRecords(query: Partial<RecordsQuery>): Promise<RecordsListResponse>;
  createRecord(input: CreateRecordInput): Promise<StrutRecord>;
  updateRecord(id: string, input: UpdateRecordInput): Promise<StrutRecord>;
  bulkRecords(input: BulkRecordActionInput): Promise<{ affected: number }>;
  listUsers(
    query: Partial<UsersQuery>,
  ): Promise<{ items: UserSummary[]; total: number }>;
  createUser(input: CreateUserInput): Promise<UserSummary>;
  updateUser(id: string, input: UpdateUserInput): Promise<UserSummary>;
  updateUserStatus(id: string, status: UserStatus): Promise<UserSummary>;
  assignUserRoles(id: string, roleIds: string[]): Promise<UserSummary>;
  assignUserGroups(id: string, groupIds: string[]): Promise<UserSummary>;
  resetUserPassword(id: string, newPassword: string): Promise<void>;
  listGroups(): Promise<GroupDto[]>;
  createGroup(input: CreateGroupInput): Promise<GroupDto>;
  updateGroup(id: string, input: UpdateGroupInput): Promise<GroupDto>;
  deleteGroup(id: string): Promise<void>;
  setGroupMembers(id: string, userIds: string[]): Promise<GroupDto>;
  setGroupRoles(id: string, roleIds: string[]): Promise<GroupDto>;
  listRbac(): Promise<{ roles: RoleDto[]; permissions: PermissionDto[] }>;
  createRole(input: CreateRoleInput): Promise<RoleDto>;
  updateRole(id: string, input: UpdateRoleInput): Promise<RoleDto>;
  updateRolePermissions(id: string, permissions: string[]): Promise<RoleDto>;
  deleteRole(id: string): Promise<void>;
  updateProfile(
    input: UpdateProfileInput,
  ): Promise<{ id: string; name: string; email: string }>;
  changePassword(input: ChangePasswordInput): Promise<void>;
  listSessions(): Promise<ActiveSessionDto[]>;
  revokeSession(id: string): Promise<void>;
  listAudit(
    query: Partial<AuditQuery>,
  ): Promise<{ items: AuditLogEntry[]; total: number }>;
  getPublicSettings(): Promise<PublicAppSettings>;
  getSettings(): Promise<AppSettings>;
  updateSettings(input: UpdateAppSettingsInput): Promise<AppSettings>;
  listNotifications(): Promise<NotificationItem[]>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  clearReadNotifications(): Promise<void>;
  listRecordComments(recordId: string): Promise<RecordComment[]>;
  createRecordComment(
    recordId: string,
    input: CreateCommentInput,
  ): Promise<RecordComment>;
  listSavedViews(): Promise<SavedView[]>;
  createSavedView(input: CreateSavedViewInput): Promise<SavedView>;
  deleteSavedView(id: string): Promise<void>;
  importRecords(input: ImportRecordsInput): Promise<{ imported: number }>;
  bulkUserStatus(input: BulkUserStatusInput): Promise<{ affected: number }>;
  cloneRole(id: string): Promise<RoleDto>;
  listApiKeys(): Promise<ApiKeyDto[]>;
  createApiKey(input: CreateApiKeyInput): Promise<CreateApiKeyResponse>;
  revokeApiKey(id: string): Promise<void>;
  revokeOtherSessions(): Promise<void>;
  getNotificationPrefs(): Promise<NotificationPrefs>;
  updateNotificationPrefs(
    input: UpdateNotificationPrefsInput,
  ): Promise<NotificationPrefs>;
  listWorkspaces(): Promise<WorkspaceItem[]>;
  createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceItem>;
  updateWorkspace(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceItem>;
  listApprovals(params?: {
    status?: string;
    workspaceId?: string;
  }): Promise<ApprovalItem[]>;
  createApproval(input: CreateApprovalInput): Promise<ApprovalItem>;
  decideApproval(id: string, input: DecideApprovalInput): Promise<ApprovalItem>;
  listWebhooks(workspaceId?: string): Promise<WebhookEndpointItem[]>;
  createWebhook(input: CreateWebhookInput): Promise<WebhookEndpointItem>;
  updateWebhook(
    id: string,
    input: UpdateWebhookInput,
  ): Promise<WebhookEndpointItem>;
  deleteWebhook(id: string): Promise<void>;
  rotateWebhookSecret(id: string): Promise<WebhookEndpointItem>;
  sendTestWebhook(id: string): Promise<WebhookDeliveryItem>;
  listWebhookDeliveries(endpointId: string): Promise<WebhookDeliveryItem[]>;
  replayWebhookDelivery(deliveryId: string): Promise<WebhookDeliveryItem>;
  getOverviewAnalytics(params: {
    range: AnalyticsRange;
    workspaceId?: string;
  }): Promise<OverviewAnalytics>;
  simulateRbac(input: { userId: string; permission: string }): Promise<{
    allowed: boolean;
    permission: string;
    userId: string;
    matchedVia: string[];
    isWildcard: boolean;
  }>;
}

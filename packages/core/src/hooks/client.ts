import type {
  ActiveSessionDto,
  AppSettings,
  AuditLogEntry,
  AuditQuery,
  BulkRecordActionInput,
  ChangePasswordInput,
  CreateGroupInput,
  CreateRecordInput,
  CreateRoleInput,
  CreateUserInput,
  GroupDto,
  NotificationItem,
  PermissionDto,
  RecordsListResponse,
  RecordsQuery,
  RoleDto,
  StrutRecord,
  UpdateAppSettingsInput,
  UpdateProfileInput,
  UpdateRecordInput,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "../schemas";

export interface StrutMeResponse {
  user: { id: string; name: string; email: string; status: UserStatus };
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
  listGroups(): Promise<GroupDto[]>;
  createGroup(input: CreateGroupInput): Promise<GroupDto>;
  setGroupMembers(id: string, userIds: string[]): Promise<GroupDto>;
  setGroupRoles(id: string, roleIds: string[]): Promise<GroupDto>;
  listRbac(): Promise<{ roles: RoleDto[]; permissions: PermissionDto[] }>;
  createRole(input: CreateRoleInput): Promise<RoleDto>;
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
  getSettings(): Promise<AppSettings>;
  updateSettings(input: UpdateAppSettingsInput): Promise<AppSettings>;
  listNotifications(): Promise<NotificationItem[]>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
}

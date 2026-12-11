import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  BulkRecordActionInput,
  BulkUserStatusInput,
  ChangePasswordInput,
  CreateApiKeyInput,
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
  ImportRecordsInput,
  PersonalNavOverride,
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
  WorkspaceNavConfig,
} from "../schemas";
import type { StrutApiClient } from "./client";
import { createQueryHooks, strutKeys } from "./queries";

const USERS_KEY = ["strut", "users"] as const;
const RECORDS_KEY = ["strut", "records"] as const;
const APPROVALS_KEY = ["strut", "approvals"] as const;
const ANALYTICS_KEY = ["strut", "analytics"] as const;
const WEBHOOKS_KEY = ["strut", "webhooks"] as const;
const GROUP_KEYS = [strutKeys.groups, USERS_KEY, strutKeys.me] as const;

type QueryKey = readonly unknown[];

function invalidateKeys(qc: QueryClient, ...keys: QueryKey[]) {
  for (const queryKey of keys) qc.invalidateQueries({ queryKey });
}

function useMut<TVars, TData = unknown>(
  mutationFn: (vars: TVars) => Promise<TData>,
  ...keys: QueryKey[]
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    ...(keys.length > 0
      ? { onSuccess: () => invalidateKeys(qc, ...keys) }
      : {}),
  });
}

function useMutDyn<TVars, TData = unknown>(
  mutationFn: (vars: TVars) => Promise<TData>,
  getKeys: (vars: TVars) => QueryKey[],
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (_data: TData, vars: TVars) =>
      invalidateKeys(qc, ...getKeys(vars)),
  });
}

export function createMutationHooks(c: StrutApiClient) {
  return {
    useCreateUser: () =>
      useMut((v: CreateUserInput) => c.createUser(v), USERS_KEY),
    useUpdateUser: () =>
      useMut(
        ({ id, input }: { id: string; input: UpdateUserInput }) =>
          c.updateUser(id, input),
        USERS_KEY,
      ),
    useUpdateUserStatus: () =>
      useMut(
        ({ id, status }: { id: string; status: UserStatus }) =>
          c.updateUserStatus(id, status),
        USERS_KEY,
        strutKeys.me,
      ),
    useAssignUserRoles: () =>
      useMut(
        ({ id, roleIds }: { id: string; roleIds: string[] }) =>
          c.assignUserRoles(id, roleIds),
        USERS_KEY,
        strutKeys.me,
      ),
    useAssignUserGroups: () =>
      useMut(
        ({ id, groupIds }: { id: string; groupIds: string[] }) =>
          c.assignUserGroups(id, groupIds),
        ...GROUP_KEYS,
      ),
    useResetUserPassword: () =>
      useMut(({ id, newPassword }: { id: string; newPassword: string }) =>
        c.resetUserPassword(id, newPassword),
      ),
    useRemoveUserMembership: () =>
      useMut(
        (id: string) => c.removeUserMembership(id),
        USERS_KEY,
        strutKeys.groups,
        strutKeys.workspaces,
      ),
    useCreateGroup: () =>
      useMut((v: CreateGroupInput) => c.createGroup(v), strutKeys.groups),
    useUpdateGroup: () =>
      useMut(
        ({ id, input }: { id: string; input: UpdateGroupInput }) =>
          c.updateGroup(id, input),
        strutKeys.groups,
      ),
    useDeleteGroup: () =>
      useMut((id: string) => c.deleteGroup(id), ...GROUP_KEYS),
    useSetGroupMembers: () =>
      useMut(
        ({ id, userIds }: { id: string; userIds: string[] }) =>
          c.setGroupMembers(id, userIds),
        ...GROUP_KEYS,
      ),
    useSetGroupRoles: () =>
      useMut(
        ({ id, roleIds }: { id: string; roleIds: string[] }) =>
          c.setGroupRoles(id, roleIds),
        ...GROUP_KEYS,
      ),
    useCreateRole: () =>
      useMut((v: CreateRoleInput) => c.createRole(v), strutKeys.rbac),
    useUpdateRole: () =>
      useMut(
        ({ id, input }: { id: string; input: UpdateRoleInput }) =>
          c.updateRole(id, input),
        strutKeys.rbac,
      ),
    useUpdateRolePermissions: () =>
      useMut(
        ({ id, permissions }: { id: string; permissions: string[] }) =>
          c.updateRolePermissions(id, permissions),
        strutKeys.rbac,
        strutKeys.me,
      ),
    useDeleteRole: () =>
      useMut((id: string) => c.deleteRole(id), strutKeys.rbac, strutKeys.me),
    useCreateRecord: () =>
      useMut((v: CreateRecordInput) => c.createRecord(v), RECORDS_KEY),
    useUpdateRecord: () =>
      useMut(
        ({ id, input }: { id: string; input: UpdateRecordInput }) =>
          c.updateRecord(id, input),
        RECORDS_KEY,
      ),
    useBulkRecords: () =>
      useMut((v: BulkRecordActionInput) => c.bulkRecords(v), RECORDS_KEY),
    useUpdateProfile: () =>
      useMut((v: UpdateProfileInput) => c.updateProfile(v), strutKeys.me),
    useChangePassword: () =>
      useMut((v: ChangePasswordInput) => c.changePassword(v)),
    useRevokeSession: () =>
      useMut((id: string) => c.revokeSession(id), strutKeys.sessions),
    useUpdateSettings: () =>
      useMut(
        (v: UpdateAppSettingsInput) => c.updateSettings(v),
        strutKeys.settings,
        strutKeys.publicSettings,
      ),
    useMarkNotificationRead: () =>
      useMut(
        (id: string) => c.markNotificationRead(id),
        strutKeys.notifications,
      ),
    useMarkNotificationUnread: () =>
      useMut(
        (id: string) => c.markNotificationUnread(id),
        strutKeys.notifications,
      ),
    useArchiveNotification: () =>
      useMut(
        (id: string) => c.archiveNotification(id),
        strutKeys.notifications,
      ),
    useSnoozeNotification: () =>
      useMut(
        ({
          id,
          preset,
        }: {
          id: string;
          preset: "1h" | "tomorrow" | "next_week";
        }) => c.snoozeNotification(id, preset),
        strutKeys.notifications,
      ),
    useDeleteNotification: () =>
      useMut((id: string) => c.deleteNotification(id), strutKeys.notifications),
    useMarkAllNotificationsRead: () =>
      useMut(() => c.markAllNotificationsRead(), strutKeys.notifications),
    useClearReadNotifications: () =>
      useMut(() => c.clearReadNotifications(), strutKeys.notifications),
    useCreateRecordComment: () =>
      useMutDyn(
        ({
          recordId,
          input,
        }: {
          recordId: string;
          input: CreateCommentInput;
        }) => c.createRecordComment(recordId, input),
        (v) => [strutKeys.recordComments(v.recordId)],
      ),
    useCreateSavedView: () =>
      useMut(
        (v: CreateSavedViewInput) => c.createSavedView(v),
        strutKeys.savedViews,
      ),
    useDeleteSavedView: () =>
      useMut((id: string) => c.deleteSavedView(id), strutKeys.savedViews),
    useImportRecords: () =>
      useMut((v: ImportRecordsInput) => c.importRecords(v), RECORDS_KEY),
    useBulkUserStatus: () =>
      useMut(
        (v: BulkUserStatusInput) => c.bulkUserStatus(v),
        USERS_KEY,
        strutKeys.me,
      ),
    useCloneRole: () => useMut((id: string) => c.cloneRole(id), strutKeys.rbac),
    useCreateApiKey: () =>
      useMut((v: CreateApiKeyInput) => c.createApiKey(v), strutKeys.apiKeys),
    useRevokeApiKey: () =>
      useMut((id: string) => c.revokeApiKey(id), strutKeys.apiKeys),
    useRevokeOtherSessions: () =>
      useMut(() => c.revokeOtherSessions(), strutKeys.sessions),
    useUpdateNotificationPrefs: () =>
      useMut(
        (v: UpdateNotificationPrefsInput) => c.updateNotificationPrefs(v),
        strutKeys.notificationPrefs,
      ),
    useSaveWorkspaceNavigation: () =>
      useMut(
        (v: WorkspaceNavConfig) => c.saveWorkspaceNavigation(v),
        strutKeys.navigation,
      ),
    useResetWorkspaceNavigation: () =>
      useMut(() => c.resetWorkspaceNavigation(), strutKeys.navigation),
    useSavePersonalNavigation: () =>
      useMut(
        (v: PersonalNavOverride) => c.savePersonalNavigation(v),
        strutKeys.navigation,
      ),
    useResetPersonalNavigation: () =>
      useMut(() => c.resetPersonalNavigation(), strutKeys.navigation),
    useCreateWorkspace: () =>
      useMut(
        (v: CreateWorkspaceInput) => c.createWorkspace(v),
        strutKeys.workspaces,
      ),
    useUpdateWorkspace: () =>
      useMut(
        ({ id, input }: { id: string; input: UpdateWorkspaceInput }) =>
          c.updateWorkspace(id, input),
        strutKeys.workspaces,
      ),
    useCreateApproval: () =>
      useMut(
        (v: CreateApprovalInput) => c.createApproval(v),
        APPROVALS_KEY,
        ANALYTICS_KEY,
      ),
    useDecideApproval: () =>
      useMut(
        ({ id, input }: { id: string; input: DecideApprovalInput }) =>
          c.decideApproval(id, input),
        APPROVALS_KEY,
        ANALYTICS_KEY,
        strutKeys.notifications,
      ),
    useCreateWebhook: () =>
      useMut(
        (v: CreateWebhookInput) => c.createWebhook(v),
        WEBHOOKS_KEY,
        strutKeys.workspaces,
      ),
    useUpdateWebhook: () =>
      useMut(
        ({ id, input }: { id: string; input: UpdateWebhookInput }) =>
          c.updateWebhook(id, input),
        WEBHOOKS_KEY,
      ),
    useDeleteWebhook: () =>
      useMut((id: string) => c.deleteWebhook(id), WEBHOOKS_KEY),
    useRotateWebhookSecret: () =>
      useMut((id: string) => c.rotateWebhookSecret(id), WEBHOOKS_KEY),
    useSendTestWebhook: () =>
      useMutDyn(
        (id: string) => c.sendTestWebhook(id),
        (id) => [strutKeys.webhookDeliveries(id), WEBHOOKS_KEY, ANALYTICS_KEY],
      ),
    useReplayWebhookDelivery: () =>
      useMut((id: string) => c.replayWebhookDelivery(id), WEBHOOKS_KEY),
    useSimulateRbac: () =>
      useMut((v: { userId: string; permission: string }) => c.simulateRbac(v)),
  };
}

export function createStrutHooks(client: StrutApiClient) {
  return {
    ...createQueryHooks(client),
    ...createMutationHooks(client),
    useSwitchWorkspace: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (workspaceId: string) =>
          client.switchWorkspace(workspaceId),
        onSuccess: (freshMe) => {
          qc.clear();
          qc.setQueryData(strutKeys.me, freshMe);
        },
      });
    },
  };
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  BulkRecordActionInput,
  BulkUserStatusInput,
  ChangePasswordInput,
  CreateApiKeyInput,
  CreateCommentInput,
  CreateRecordInput,
  CreateSavedViewInput,
  ImportRecordsInput,
  PersonalNavOverride,
  UpdateAppSettingsInput,
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
  UpdateRecordInput,
  WorkspaceNavConfig,
} from "../schemas";
import type { StrutApiClient } from "./client";
import { createAdminMutationHooks } from "./mutations-admin";
import { createQueryHooks, strutKeys } from "./queries";

export function createMutationHooks(client: StrutApiClient) {
  return {
    ...createAdminMutationHooks(client),
    useCreateRecord: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateRecordInput) => client.createRecord(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "records"] }),
      });
    },
    useUpdateRecord: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, input }: { id: string; input: UpdateRecordInput }) =>
          client.updateRecord(id, input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "records"] }),
      });
    },
    useBulkRecords: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: BulkRecordActionInput) => client.bulkRecords(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "records"] }),
      });
    },
    useUpdateProfile: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: UpdateProfileInput) => client.updateProfile(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.me }),
      });
    },
    useChangePassword: () =>
      useMutation({
        mutationFn: (input: ChangePasswordInput) =>
          client.changePassword(input),
      }),
    useRevokeSession: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.revokeSession(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.sessions }),
      });
    },
    useUpdateSettings: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: UpdateAppSettingsInput) =>
          client.updateSettings(input),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: strutKeys.settings });
          qc.invalidateQueries({ queryKey: strutKeys.publicSettings });
        },
      });
    },
    useMarkNotificationRead: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.markNotificationRead(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useMarkNotificationUnread: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.markNotificationUnread(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useArchiveNotification: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.archiveNotification(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useSnoozeNotification: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({
          id,
          preset,
        }: {
          id: string;
          preset: "1h" | "tomorrow" | "next_week";
        }) => client.snoozeNotification(id, preset),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useDeleteNotification: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.deleteNotification(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useMarkAllNotificationsRead: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: () => client.markAllNotificationsRead(),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useClearReadNotifications: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: () => client.clearReadNotifications(),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
    useCreateRecordComment: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({
          recordId,
          input,
        }: {
          recordId: string;
          input: CreateCommentInput;
        }) => client.createRecordComment(recordId, input),
        onSuccess: (_, vars) =>
          qc.invalidateQueries({
            queryKey: strutKeys.recordComments(vars.recordId),
          }),
      });
    },
    useCreateSavedView: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateSavedViewInput) =>
          client.createSavedView(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.savedViews }),
      });
    },
    useDeleteSavedView: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.deleteSavedView(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.savedViews }),
      });
    },
    useImportRecords: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: ImportRecordsInput) => client.importRecords(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "records"] }),
      });
    },
    useBulkUserStatus: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: BulkUserStatusInput) =>
          client.bulkUserStatus(input),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useCloneRole: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.cloneRole(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.rbac }),
      });
    },
    useCreateApiKey: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateApiKeyInput) => client.createApiKey(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.apiKeys }),
      });
    },
    useRevokeApiKey: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.revokeApiKey(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.apiKeys }),
      });
    },
    useRevokeOtherSessions: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: () => client.revokeOtherSessions(),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.sessions }),
      });
    },
    useUpdateNotificationPrefs: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: UpdateNotificationPrefsInput) =>
          client.updateNotificationPrefs(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notificationPrefs }),
      });
    },
    useSaveWorkspaceNavigation: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: WorkspaceNavConfig) =>
          client.saveWorkspaceNavigation(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.navigation }),
      });
    },
    useResetWorkspaceNavigation: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: () => client.resetWorkspaceNavigation(),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.navigation }),
      });
    },
    useSavePersonalNavigation: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: PersonalNavOverride) =>
          client.savePersonalNavigation(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.navigation }),
      });
    },
    useResetPersonalNavigation: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: () => client.resetPersonalNavigation(),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.navigation }),
      });
    },
  };
}

import { createEnterpriseMutationHooks } from "./mutations-enterprise";

export function createStrutHooks(client: StrutApiClient) {
  return {
    ...createQueryHooks(client),
    ...createMutationHooks(client),
    ...createEnterpriseMutationHooks(client),
  };
}

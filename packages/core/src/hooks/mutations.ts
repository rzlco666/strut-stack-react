import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  BulkRecordActionInput,
  ChangePasswordInput,
  CreateRecordInput,
  UpdateAppSettingsInput,
  UpdateProfileInput,
  UpdateRecordInput,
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
    useMarkAllNotificationsRead: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: () => client.markAllNotificationsRead(),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.notifications }),
      });
    },
  };
}

export function createStrutHooks(client: StrutApiClient) {
  return {
    ...createQueryHooks(client),
    ...createMutationHooks(client),
  };
}

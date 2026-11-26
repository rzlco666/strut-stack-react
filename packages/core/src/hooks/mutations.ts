import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  BulkRecordActionInput,
  CreateRecordInput,
  UpdateAppSettingsInput,
  UpdateRecordInput,
} from "../schemas";
import type { StrutApiClient } from "./client";
import { createQueryHooks, strutKeys } from "./queries";

export function createMutationHooks(client: StrutApiClient) {
  return {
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
    useUpdateSettings: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: UpdateAppSettingsInput) =>
          client.updateSettings(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.settings }),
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

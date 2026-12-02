import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  CreateApprovalInput,
  CreateWebhookInput,
  CreateWorkspaceInput,
  DecideApprovalInput,
  UpdateWebhookInput,
  UpdateWorkspaceInput,
} from "../schemas";
import type { StrutApiClient } from "./client";
import { strutKeys } from "./queries";

export function createEnterpriseMutationHooks(client: StrutApiClient) {
  return {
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
    useCreateWorkspace: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateWorkspaceInput) =>
          client.createWorkspace(input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.workspaces }),
      });
    },
    useUpdateWorkspace: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({
          id,
          input,
        }: {
          id: string;
          input: UpdateWorkspaceInput;
        }) => client.updateWorkspace(id, input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: strutKeys.workspaces }),
      });
    },
    useCreateApproval: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateApprovalInput) =>
          client.createApproval(input),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "approvals"] });
          qc.invalidateQueries({ queryKey: ["strut", "analytics"] });
        },
      });
    },
    useDecideApproval: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({
          id,
          input,
        }: {
          id: string;
          input: DecideApprovalInput;
        }) => client.decideApproval(id, input),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "approvals"] });
          qc.invalidateQueries({ queryKey: ["strut", "analytics"] });
          qc.invalidateQueries({ queryKey: strutKeys.notifications });
        },
      });
    },
    useCreateWebhook: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateWebhookInput) => client.createWebhook(input),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "webhooks"] });
          qc.invalidateQueries({ queryKey: strutKeys.workspaces });
        },
      });
    },
    useUpdateWebhook: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({
          id,
          input,
        }: {
          id: string;
          input: UpdateWebhookInput;
        }) => client.updateWebhook(id, input),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "webhooks"] }),
      });
    },
    useDeleteWebhook: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.deleteWebhook(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "webhooks"] }),
      });
    },
    useRotateWebhookSecret: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.rotateWebhookSecret(id),
        onSuccess: () =>
          qc.invalidateQueries({ queryKey: ["strut", "webhooks"] }),
      });
    },
    useSendTestWebhook: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.sendTestWebhook(id),
        onSuccess: (_, id) => {
          qc.invalidateQueries({
            queryKey: strutKeys.webhookDeliveries(id),
          });
          qc.invalidateQueries({ queryKey: ["strut", "webhooks"] });
          qc.invalidateQueries({ queryKey: ["strut", "analytics"] });
        },
      });
    },
    useReplayWebhookDelivery: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (deliveryId: string) =>
          client.replayWebhookDelivery(deliveryId),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "webhooks"] });
        },
      });
    },
    useSimulateRbac: () =>
      useMutation({
        mutationFn: (input: { userId: string; permission: string }) =>
          client.simulateRbac(input),
      }),
  };
}

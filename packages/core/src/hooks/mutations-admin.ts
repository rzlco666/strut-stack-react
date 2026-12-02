import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  CreateGroupInput,
  CreateRoleInput,
  CreateUserInput,
  UpdateGroupInput,
  UpdateRoleInput,
  UpdateUserInput,
  UserStatus,
} from "../schemas";
import type { StrutApiClient } from "./client";
import { strutKeys } from "./queries";

export function createAdminMutationHooks(client: StrutApiClient) {
  return {
    useCreateUser: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateUserInput) => client.createUser(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: ["strut", "users"] }),
      });
    },
    useUpdateUser: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, input }: { id: string; input: UpdateUserInput }) =>
          client.updateUser(id, input),
        onSuccess: () => qc.invalidateQueries({ queryKey: ["strut", "users"] }),
      });
    },
    useUpdateUserStatus: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, status }: { id: string; status: UserStatus }) =>
          client.updateUserStatus(id, status),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useAssignUserRoles: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, roleIds }: { id: string; roleIds: string[] }) =>
          client.assignUserRoles(id, roleIds),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useAssignUserGroups: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, groupIds }: { id: string; groupIds: string[] }) =>
          client.assignUserGroups(id, groupIds),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.groups });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useResetUserPassword: () =>
      useMutation({
        mutationFn: ({
          id,
          newPassword,
        }: {
          id: string;
          newPassword: string;
        }) => client.resetUserPassword(id, newPassword),
      }),
    useRemoveUserMembership: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.removeUserMembership(id),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.groups });
          qc.invalidateQueries({ queryKey: strutKeys.workspaces });
        },
      });
    },
    useCreateGroup: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateGroupInput) => client.createGroup(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.groups }),
      });
    },
    useUpdateGroup: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, input }: { id: string; input: UpdateGroupInput }) =>
          client.updateGroup(id, input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.groups }),
      });
    },
    useDeleteGroup: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.deleteGroup(id),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: strutKeys.groups });
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useSetGroupMembers: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, userIds }: { id: string; userIds: string[] }) =>
          client.setGroupMembers(id, userIds),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: strutKeys.groups });
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useSetGroupRoles: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, roleIds }: { id: string; roleIds: string[] }) =>
          client.setGroupRoles(id, roleIds),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: strutKeys.groups });
          qc.invalidateQueries({ queryKey: ["strut", "users"] });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useCreateRole: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: CreateRoleInput) => client.createRole(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.rbac }),
      });
    },
    useUpdateRole: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, input }: { id: string; input: UpdateRoleInput }) =>
          client.updateRole(id, input),
        onSuccess: () => qc.invalidateQueries({ queryKey: strutKeys.rbac }),
      });
    },
    useUpdateRolePermissions: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({
          id,
          permissions,
        }: {
          id: string;
          permissions: string[];
        }) => client.updateRolePermissions(id, permissions),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: strutKeys.rbac });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
    useDeleteRole: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => client.deleteRole(id),
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: strutKeys.rbac });
          qc.invalidateQueries({ queryKey: strutKeys.me });
        },
      });
    },
  };
}

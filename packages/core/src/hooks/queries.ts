import { useQuery } from "@tanstack/react-query";
import type { AuditQuery, RecordsQuery, UsersQuery } from "../schemas";
import type { StrutApiClient } from "./client";

export const strutKeys = {
  me: ["strut", "me"] as const,
  records: (q: Partial<RecordsQuery>) => ["strut", "records", q] as const,
  users: (q: Partial<UsersQuery>) => ["strut", "users", q] as const,
  groups: ["strut", "groups"] as const,
  rbac: ["strut", "rbac"] as const,
  sessions: ["strut", "sessions"] as const,
  audit: (q: Partial<AuditQuery>) => ["strut", "audit", q] as const,
  settings: ["strut", "settings"] as const,
  publicSettings: ["strut", "settings", "public"] as const,
  notifications: ["strut", "notifications"] as const,
};

export interface QueryOpts {
  enabled?: boolean;
}

export function createQueryHooks(client: StrutApiClient) {
  return {
    useMe: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.me,
        queryFn: () => client.getMe(),
        enabled: opts?.enabled,
      }),
    useRecords: (query: Partial<RecordsQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.records(query),
        queryFn: () => client.listRecords(query),
        enabled: opts?.enabled,
      }),
    useUsers: (query: Partial<UsersQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.users(query),
        queryFn: () => client.listUsers(query),
        enabled: opts?.enabled,
      }),
    useGroups: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.groups,
        queryFn: () => client.listGroups(),
        enabled: opts?.enabled,
      }),
    useRbac: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.rbac,
        queryFn: () => client.listRbac(),
        enabled: opts?.enabled,
      }),
    useSessions: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.sessions,
        queryFn: () => client.listSessions(),
        enabled: opts?.enabled,
      }),
    useAudit: (query: Partial<AuditQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.audit(query),
        queryFn: () => client.listAudit(query),
        enabled: opts?.enabled,
      }),
    useSettings: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.settings,
        queryFn: () => client.getSettings(),
        enabled: opts?.enabled,
      }),
    usePublicSettings: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.publicSettings,
        queryFn: () => client.getPublicSettings(),
        enabled: opts?.enabled,
      }),
    useNotifications: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.notifications,
        queryFn: () => client.listNotifications(),
        enabled: opts?.enabled,
      }),
  };
}

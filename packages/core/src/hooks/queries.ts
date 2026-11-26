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
  notifications: ["strut", "notifications"] as const,
};

export function createQueryHooks(client: StrutApiClient) {
  return {
    useMe: () =>
      useQuery({ queryKey: strutKeys.me, queryFn: () => client.getMe() }),
    useRecords: (query: Partial<RecordsQuery>) =>
      useQuery({
        queryKey: strutKeys.records(query),
        queryFn: () => client.listRecords(query),
      }),
    useUsers: (query: Partial<UsersQuery>) =>
      useQuery({
        queryKey: strutKeys.users(query),
        queryFn: () => client.listUsers(query),
      }),
    useGroups: () =>
      useQuery({
        queryKey: strutKeys.groups,
        queryFn: () => client.listGroups(),
      }),
    useRbac: () =>
      useQuery({ queryKey: strutKeys.rbac, queryFn: () => client.listRbac() }),
    useSessions: () =>
      useQuery({
        queryKey: strutKeys.sessions,
        queryFn: () => client.listSessions(),
      }),
    useAudit: (query: Partial<AuditQuery>) =>
      useQuery({
        queryKey: strutKeys.audit(query),
        queryFn: () => client.listAudit(query),
      }),
    useSettings: () =>
      useQuery({
        queryKey: strutKeys.settings,
        queryFn: () => client.getSettings(),
      }),
    useNotifications: () =>
      useQuery({
        queryKey: strutKeys.notifications,
        queryFn: () => client.listNotifications(),
      }),
  };
}

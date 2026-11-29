import { useQuery } from "@tanstack/react-query";
import type {
  AnalyticsRange,
  AuditQuery,
  RecordsQuery,
  UsersQuery,
} from "../schemas";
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
  apiKeys: ["strut", "settings", "api-keys"] as const,
  notifications: ["strut", "notifications"] as const,
  notificationPrefs: ["strut", "profile", "notification-prefs"] as const,
  recordComments: (id: string) => ["strut", "records", id, "comments"] as const,
  savedViews: ["strut", "records", "views"] as const,
  workspaces: ["strut", "workspaces"] as const,
  approvals: (q?: { status?: string; workspaceId?: string }) =>
    ["strut", "approvals", q ?? {}] as const,
  webhooks: (workspaceId?: string) =>
    ["strut", "webhooks", workspaceId ?? "all"] as const,
  webhookDeliveries: (endpointId: string) =>
    ["strut", "webhooks", endpointId, "deliveries"] as const,
  overviewAnalytics: (range: AnalyticsRange, workspaceId?: string) =>
    ["strut", "analytics", "overview", range, workspaceId ?? "all"] as const,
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
        enabled: opts?.enabled ?? true,
      }),
    useRecords: (query: Partial<RecordsQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.records(query),
        queryFn: () => client.listRecords(query),
        enabled: opts?.enabled ?? true,
      }),
    useUsers: (query: Partial<UsersQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.users(query),
        queryFn: () => client.listUsers(query),
        enabled: opts?.enabled ?? true,
      }),
    useGroups: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.groups,
        queryFn: () => client.listGroups(),
        enabled: opts?.enabled ?? true,
      }),
    useRbac: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.rbac,
        queryFn: () => client.listRbac(),
        enabled: opts?.enabled ?? true,
      }),
    useSessions: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.sessions,
        queryFn: () => client.listSessions(),
        enabled: opts?.enabled ?? true,
      }),
    useAudit: (query: Partial<AuditQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.audit(query),
        queryFn: () => client.listAudit(query),
        enabled: opts?.enabled ?? true,
      }),
    useSettings: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.settings,
        queryFn: () => client.getSettings(),
        enabled: opts?.enabled ?? true,
      }),
    usePublicSettings: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.publicSettings,
        queryFn: () => client.getPublicSettings(),
        enabled: opts?.enabled ?? true,
      }),
    useNotifications: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.notifications,
        queryFn: () => client.listNotifications(),
        enabled: opts?.enabled ?? true,
      }),
    useRecordComments: (recordId: string, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.recordComments(recordId),
        queryFn: () => client.listRecordComments(recordId),
        enabled: opts?.enabled ?? true,
      }),
    useSavedViews: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.savedViews,
        queryFn: () => client.listSavedViews(),
        enabled: opts?.enabled ?? true,
      }),
    useApiKeys: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.apiKeys,
        queryFn: () => client.listApiKeys(),
        enabled: opts?.enabled ?? true,
      }),
    useNotificationPrefs: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.notificationPrefs,
        queryFn: () => client.getNotificationPrefs(),
        enabled: opts?.enabled ?? true,
      }),
    useWorkspaces: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.workspaces,
        queryFn: () => client.listWorkspaces(),
        enabled: opts?.enabled ?? true,
      }),
    useApprovals: (
      params?: { status?: string; workspaceId?: string },
      opts?: QueryOpts,
    ) =>
      useQuery({
        queryKey: strutKeys.approvals(params),
        queryFn: () => client.listApprovals(params),
        enabled: opts?.enabled ?? true,
      }),
    useWebhooks: (workspaceId?: string, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.webhooks(workspaceId),
        queryFn: () => client.listWebhooks(workspaceId),
        enabled: opts?.enabled ?? true,
      }),
    useWebhookDeliveries: (endpointId: string, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.webhookDeliveries(endpointId),
        queryFn: () => client.listWebhookDeliveries(endpointId),
        enabled: opts?.enabled ?? true,
      }),
    useOverviewAnalytics: (
      params: { range: AnalyticsRange; workspaceId?: string },
      opts?: QueryOpts,
    ) =>
      useQuery({
        queryKey: strutKeys.overviewAnalytics(params.range, params.workspaceId),
        queryFn: () => client.getOverviewAnalytics(params),
        enabled: opts?.enabled ?? true,
      }),
  };
}

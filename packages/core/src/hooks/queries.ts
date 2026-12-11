import { useQuery } from "@tanstack/react-query";
import type {
  AnalyticsRange,
  AuditQuery,
  NotificationListQuery,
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
    ["strut", "webhooks", workspaceId ?? "active"] as const,
  webhookDeliveries: (endpointId: string) =>
    ["strut", "webhooks", endpointId, "deliveries"] as const,
  overviewAnalytics: (range: AnalyticsRange, workspaceId?: string) =>
    ["strut", "analytics", "overview", range, workspaceId ?? "active"] as const,
  navigation: ["strut", "navigation"] as const,
};

export interface QueryOpts {
  enabled?: boolean;
}

export function createQueryHooks(client: StrutApiClient) {
  return {
    useMe: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.me,
        queryFn: ({ signal }) => client.getMe({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useRecords: (query: Partial<RecordsQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.records(query),
        queryFn: ({ signal }) => client.listRecords(query, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useUsers: (query: Partial<UsersQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.users(query),
        queryFn: ({ signal }) => client.listUsers(query, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useGroups: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.groups,
        queryFn: ({ signal }) => client.listGroups({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useRbac: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.rbac,
        queryFn: ({ signal }) => client.listRbac({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useSessions: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.sessions,
        queryFn: ({ signal }) => client.listSessions({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useAudit: (query: Partial<AuditQuery>, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.audit(query),
        queryFn: ({ signal }) => client.listAudit(query, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useSettings: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.settings,
        queryFn: ({ signal }) => client.getSettings({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    usePublicSettings: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.publicSettings,
        queryFn: ({ signal }) => client.getPublicSettings({ signal }),
        enabled: opts?.enabled ?? true,
        staleTime: 30_000,
        gcTime: 30_000,
        refetchOnWindowFocus: false,
      }),
    useNotifications: (
      query?: Partial<NotificationListQuery>,
      opts?: QueryOpts,
    ) =>
      useQuery({
        queryKey: [...strutKeys.notifications, query ?? {}],
        queryFn: ({ signal }) => client.listNotifications(query, { signal }),
        enabled: opts?.enabled ?? true,
        refetchInterval: 30_000,
      }),
    useRecord: (id: string | undefined, opts?: QueryOpts) =>
      useQuery({
        queryKey: ["strut", "record", id],
        queryFn: ({ signal }) => client.getRecord(id ?? "", { signal }),
        enabled: Boolean(id) && (opts?.enabled ?? true),
      }),
    useApproval: (id: string | undefined, opts?: QueryOpts) =>
      useQuery({
        queryKey: ["strut", "approval", id],
        queryFn: ({ signal }) => client.getApproval(id ?? "", { signal }),
        enabled: Boolean(id) && (opts?.enabled ?? true),
      }),
    useAuditEntry: (id: string | undefined, opts?: QueryOpts) =>
      useQuery({
        queryKey: ["strut", "auditEntry", id],
        queryFn: ({ signal }) => client.getAuditEntry(id ?? "", { signal }),
        enabled: Boolean(id) && (opts?.enabled ?? true),
      }),
    useWebhook: (id: string | undefined, opts?: QueryOpts) =>
      useQuery({
        queryKey: ["strut", "webhook", id],
        queryFn: ({ signal }) => client.getWebhook(id ?? "", { signal }),
        enabled: Boolean(id) && (opts?.enabled ?? true),
      }),
    useRecordComments: (recordId: string, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.recordComments(recordId),
        queryFn: ({ signal }) =>
          client.listRecordComments(recordId, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useSavedViews: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.savedViews,
        queryFn: ({ signal }) => client.listSavedViews({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useApiKeys: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.apiKeys,
        queryFn: ({ signal }) => client.listApiKeys({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useNotificationPrefs: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.notificationPrefs,
        queryFn: ({ signal }) => client.getNotificationPrefs({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useWorkspaces: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.workspaces,
        queryFn: ({ signal }) => client.listWorkspaces({ signal }),
        enabled: opts?.enabled ?? true,
      }),
    useApprovals: (
      params?: { status?: string; workspaceId?: string },
      opts?: QueryOpts,
    ) =>
      useQuery({
        queryKey: strutKeys.approvals(params),
        queryFn: ({ signal }) => client.listApprovals(params, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useWebhooks: (workspaceId?: string, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.webhooks(workspaceId),
        queryFn: ({ signal }) => client.listWebhooks(workspaceId, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useWebhookDeliveries: (endpointId: string, opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.webhookDeliveries(endpointId),
        queryFn: ({ signal }) =>
          client.listWebhookDeliveries(endpointId, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useOverviewAnalytics: (
      params: { range: AnalyticsRange; workspaceId?: string },
      opts?: QueryOpts,
    ) =>
      useQuery({
        queryKey: strutKeys.overviewAnalytics(params.range, params.workspaceId),
        queryFn: ({ signal }) =>
          client.getOverviewAnalytics(params, { signal }),
        enabled: opts?.enabled ?? true,
      }),
    useNavigation: (opts?: QueryOpts) =>
      useQuery({
        queryKey: strutKeys.navigation,
        queryFn: ({ signal }) => client.getNavigation({ signal }),
        enabled: opts?.enabled ?? true,
      }),
  };
}

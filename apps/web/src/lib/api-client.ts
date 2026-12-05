import type { AppType } from "@strut/api/rpc";
import {
  type ApiError,
  type AppSettings,
  type AuditQuery,
  err,
  isTranslationKey,
  ok,
  type RecordsQuery,
  type Result,
  type TranslationKey,
  type UsersQuery,
} from "@strut/core";
import {
  createStrutHooks,
  type RequestOpts,
  type StrutApiClient,
} from "@strut/core/hooks";
import { QueryClient } from "@tanstack/react-query";
import type { hc } from "hono/client";

// Verified type-only RPC binding against @strut/api AppType (0 bytes runtime)
export type StrutRpcClient = ReturnType<typeof hc<AppType>>;

export class StrutApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

let activeWorkspaceHeaderId: string | null = null;
export function setClientWorkspaceId(id: string | null) {
  activeWorkspaceHeaderId = id;
}

function shouldAttachWorkspaceHeader(path: string): boolean {
  return (
    !path.startsWith("/api/auth/") &&
    path !== "/api/me" &&
    path !== "/api/settings/public" &&
    path !== "/api/workspaces/switch" &&
    !path.startsWith("/api/profile")
  );
}

export function toQueryString(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function unwrapResult<T>(res: Result<T, StrutApiError>): T {
  if (!res.ok) throw res.error;
  return res.data;
}

export async function apiResult<T>(
  path: string,
  init?: RequestInit,
): Promise<Result<T, StrutApiError>> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(activeWorkspaceHeaderId && shouldAttachWorkspaceHeader(path)
        ? { "X-Workspace-Id": activeWorkspaceHeaderId }
        : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    let payload: ApiError["error"] | undefined;
    try {
      const json = (await res.json()) as Partial<ApiError>;
      payload = json?.error;
    } catch {
      // non-JSON error body
    }
    if (res.status === 409 && payload?.code === "TENANT_MISMATCH") {
      setClientWorkspaceId(null);
      void queryClient.invalidateQueries({ queryKey: ["strut", "me"] });
    }
    return err(
      new StrutApiError(
        res.status,
        payload?.code ??
          (res.status === 401 ? "UNAUTHORIZED" : "INTERNAL_ERROR"),
        payload?.message ?? res.statusText,
        payload?.fieldErrors,
      ),
    );
  }
  if (res.status === 204) return ok(undefined as T);
  return ok((await res.json()) as T);
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  return unwrapResult(await apiResult<T>(path, init));
}

const jsonInit = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});

const signalInit = (opts?: RequestOpts): RequestInit | undefined =>
  opts?.signal ? { signal: opts.signal } : undefined;

export const strutApiClient: StrutApiClient = {
  getMe: async (opts) => {
    const me = await apiRequest<Awaited<ReturnType<StrutApiClient["getMe"]>>>(
      "/api/auth/me",
      signalInit(opts),
    );
    setClientWorkspaceId(me.activeWorkspace.id);
    return me;
  },
  listRecords: (q: Partial<RecordsQuery>, opts) =>
    apiRequest(`/api/records${toQueryString(q)}`, signalInit(opts)),
  createRecord: (input) => apiRequest("/api/records", jsonInit("POST", input)),
  updateRecord: (id, input) =>
    apiRequest(`/api/records/${id}`, jsonInit("PATCH", input)),
  bulkRecords: (input) =>
    apiRequest("/api/records/bulk", jsonInit("POST", input)),
  listUsers: (q: Partial<UsersQuery>, opts) =>
    apiRequest(`/api/users${toQueryString(q)}`, signalInit(opts)),
  createUser: (input) => apiRequest("/api/users", jsonInit("POST", input)),
  updateUser: (id, input) =>
    apiRequest(`/api/users/${id}`, jsonInit("PATCH", input)),
  updateUserStatus: (id, status) =>
    apiRequest(`/api/users/${id}/status`, jsonInit("PATCH", { status })),
  assignUserRoles: (id, roleIds) =>
    apiRequest(`/api/users/${id}/roles`, jsonInit("PUT", { roleIds })),
  assignUserGroups: (id, groupIds) =>
    apiRequest(`/api/users/${id}/groups`, jsonInit("PUT", { groupIds })),
  resetUserPassword: (id, newPassword) =>
    apiRequest(
      `/api/users/${id}/reset-password`,
      jsonInit("POST", { newPassword }),
    ),
  removeUserMembership: (id) =>
    apiRequest(`/api/users/${id}`, { method: "DELETE" }),
  listGroups: (opts) => apiRequest("/api/groups", signalInit(opts)),
  createGroup: (input) => apiRequest("/api/groups", jsonInit("POST", input)),
  updateGroup: (id, input) =>
    apiRequest(`/api/groups/${id}`, jsonInit("PATCH", input)),
  deleteGroup: (id) => apiRequest(`/api/groups/${id}`, { method: "DELETE" }),
  setGroupMembers: (id, userIds) =>
    apiRequest(`/api/groups/${id}/members`, jsonInit("PUT", { userIds })),
  setGroupRoles: (id, roleIds) =>
    apiRequest(`/api/groups/${id}/roles`, jsonInit("PUT", { roleIds })),
  listRbac: (opts) => apiRequest("/api/rbac", signalInit(opts)),
  createRole: (input) => apiRequest("/api/rbac/roles", jsonInit("POST", input)),
  updateRole: (id, input) =>
    apiRequest(`/api/rbac/roles/${id}`, jsonInit("PATCH", input)),
  updateRolePermissions: (id, permissions) =>
    apiRequest(
      `/api/rbac/roles/${id}/permissions`,
      jsonInit("PUT", { permissions }),
    ),
  deleteRole: (id) => apiRequest(`/api/rbac/roles/${id}`, { method: "DELETE" }),
  updateProfile: (input) =>
    apiRequest("/api/profile", jsonInit("PATCH", input)),
  changePassword: (input) =>
    apiRequest("/api/profile/password", jsonInit("POST", input)),
  listSessions: (opts) => apiRequest("/api/profile/sessions", signalInit(opts)),
  revokeSession: (id) =>
    apiRequest(`/api/profile/sessions/${id}`, { method: "DELETE" }),
  listAudit: (q: Partial<AuditQuery>, opts) =>
    apiRequest(`/api/audit${toQueryString(q)}`, signalInit(opts)),
  getPublicSettings: (opts) =>
    apiRequest("/api/settings/public", signalInit(opts)),
  getSettings: (opts): Promise<AppSettings> =>
    apiRequest("/api/settings", signalInit(opts)),
  updateSettings: (input) =>
    apiRequest("/api/settings", jsonInit("PATCH", input)),
  listNotifications: (query, opts) => {
    const qs = new URLSearchParams();
    if (query?.scope) qs.set("scope", query.scope);
    if (query?.category) qs.set("category", query.category);
    if (query?.unreadOnly) qs.set("unreadOnly", "true");
    if (query?.includeArchived) qs.set("includeArchived", "true");
    if (query?.page) qs.set("page", String(query.page));
    if (query?.pageSize) qs.set("pageSize", String(query.pageSize));
    const q = qs.toString();
    return apiRequest(
      `/api/notifications${q ? `?${q}` : ""}`,
      signalInit(opts),
    );
  },
  markNotificationRead: (id) =>
    apiRequest(`/api/notifications/${id}/read`, { method: "POST" }),
  markNotificationUnread: (id) =>
    apiRequest(`/api/notifications/${id}/unread`, { method: "POST" }),
  archiveNotification: (id) =>
    apiRequest(`/api/notifications/${id}/archive`, { method: "POST" }),
  snoozeNotification: (id, preset) =>
    apiRequest(`/api/notifications/${id}/snooze`, jsonInit("POST", { preset })),
  deleteNotification: (id) =>
    apiRequest(`/api/notifications/${id}`, { method: "DELETE" }),
  markAllNotificationsRead: () =>
    apiRequest("/api/notifications/read-all", { method: "POST" }),
  clearReadNotifications: () =>
    apiRequest("/api/notifications/read", { method: "DELETE" }),
  getRecord: (id, opts) => apiRequest(`/api/records/${id}`, signalInit(opts)),
  getApproval: (id, opts) =>
    apiRequest(`/api/approvals/${id}`, signalInit(opts)),
  getAuditEntry: (id, opts) => apiRequest(`/api/audit/${id}`, signalInit(opts)),
  getWebhook: (id, opts) => apiRequest(`/api/webhooks/${id}`, signalInit(opts)),
  listRecordComments: (recordId, opts) =>
    apiRequest(`/api/records/${recordId}/comments`, signalInit(opts)),
  createRecordComment: (recordId, input) =>
    apiRequest(`/api/records/${recordId}/comments`, jsonInit("POST", input)),
  listSavedViews: (opts) => apiRequest("/api/records/views", signalInit(opts)),
  createSavedView: (input) =>
    apiRequest("/api/records/views", jsonInit("POST", input)),
  deleteSavedView: (id) =>
    apiRequest(`/api/records/views/${id}`, { method: "DELETE" }),
  importRecords: (input) =>
    apiRequest("/api/records/import", jsonInit("POST", input)),
  bulkUserStatus: (input) =>
    apiRequest("/api/users/bulk-status", jsonInit("POST", input)),
  cloneRole: (id) =>
    apiRequest(`/api/rbac/roles/${id}/clone`, { method: "POST" }),
  listApiKeys: (opts) => apiRequest("/api/settings/api-keys", signalInit(opts)),
  createApiKey: (input) =>
    apiRequest("/api/settings/api-keys", jsonInit("POST", input)),
  revokeApiKey: (id) =>
    apiRequest(`/api/settings/api-keys/${id}`, { method: "DELETE" }),
  revokeOtherSessions: () =>
    apiRequest("/api/profile/sessions", { method: "DELETE" }),
  getNotificationPrefs: (opts) =>
    apiRequest("/api/profile/notification-prefs", signalInit(opts)),
  updateNotificationPrefs: (input) =>
    apiRequest("/api/profile/notification-prefs", jsonInit("PATCH", input)),
  listWorkspaces: (opts) => apiRequest("/api/workspaces", signalInit(opts)),
  switchWorkspace: async (workspaceId) => {
    await queryClient.cancelQueries();
    const me = await apiRequest<
      Awaited<ReturnType<StrutApiClient["switchWorkspace"]>>
    >("/api/workspaces/switch", jsonInit("POST", { workspaceId }));
    setClientWorkspaceId(me.activeWorkspace.id);
    return me;
  },
  createWorkspace: (input) =>
    apiRequest("/api/workspaces", jsonInit("POST", input)),
  updateWorkspace: (id, input) =>
    apiRequest(`/api/workspaces/${id}`, jsonInit("PATCH", input)),
  listApprovals: (params, opts) =>
    apiRequest(
      `/api/approvals${toQueryString(params ?? {})}`,
      signalInit(opts),
    ),
  createApproval: (input) =>
    apiRequest("/api/approvals", jsonInit("POST", input)),
  decideApproval: (id, input) =>
    apiRequest(`/api/approvals/${id}/decide`, jsonInit("POST", input)),
  listWebhooks: (workspaceId, opts) =>
    apiRequest(
      `/api/webhooks${workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ""}`,
      signalInit(opts),
    ),
  createWebhook: (input) =>
    apiRequest("/api/webhooks", jsonInit("POST", input)),
  updateWebhook: (id, input) =>
    apiRequest(`/api/webhooks/${id}`, jsonInit("PATCH", input)),
  deleteWebhook: (id) =>
    apiRequest(`/api/webhooks/${id}`, { method: "DELETE" }),
  rotateWebhookSecret: (id) =>
    apiRequest(`/api/webhooks/${id}/rotate-secret`, { method: "POST" }),
  sendTestWebhook: (id) =>
    apiRequest(`/api/webhooks/${id}/test`, { method: "POST" }),
  listWebhookDeliveries: (endpointId, opts) =>
    apiRequest(`/api/webhooks/${endpointId}/deliveries`, signalInit(opts)),
  replayWebhookDelivery: (deliveryId) =>
    apiRequest(`/api/webhooks/deliveries/${deliveryId}/replay`, {
      method: "POST",
    }),
  getOverviewAnalytics: (params, opts) =>
    apiRequest(
      `/api/analytics/overview${toQueryString(params)}`,
      signalInit(opts),
    ),
  simulateRbac: (input) =>
    apiRequest("/api/rbac/simulate", jsonInit("POST", input)),
  getNavigation: (opts) => apiRequest("/api/navigation", signalInit(opts)),
  saveWorkspaceNavigation: (config) =>
    apiRequest("/api/navigation/workspace", jsonInit("PUT", config)),
  resetWorkspaceNavigation: () =>
    apiRequest("/api/navigation/workspace", { method: "DELETE" }),
  savePersonalNavigation: (override) =>
    apiRequest("/api/navigation/personal", jsonInit("PUT", override)),
  resetPersonalNavigation: () =>
    apiRequest("/api/navigation/personal", { method: "DELETE" }),
};

export const strutHooks = createStrutHooks(strutApiClient);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

export function resolveErrorMessage(
  err: unknown,
  t: (key: TranslationKey) => string,
): string {
  if (err instanceof StrutApiError) {
    const key = `error.${err.code}`;
    return isTranslationKey(key) ? t(key) : err.message;
  }
  return err instanceof Error ? err.message : t("error.INTERNAL_ERROR");
}

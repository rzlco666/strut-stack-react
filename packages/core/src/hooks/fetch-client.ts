import type { ApiError } from "../errors";
import { isTranslationKey } from "../i18n";
import type { TranslationKey } from "../i18n/en";
import { err, ok, type Result } from "../result";
import type { RequestOpts, StrutApiClient } from "./client";

export class StrutHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export interface CreateStrutFetchClientOptions {
  baseUrl: string;
  getWorkspaceId: () => string | null;
  setWorkspaceId: (id: string | null) => void;
  onTenantMismatch?: () => void;
  beforeSwitchWorkspace?: () => Promise<void>;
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

export function unwrapResult<T>(res: Result<T, StrutHttpError>): T {
  if (!res.ok) throw res.error;
  return res.data;
}

export function resolveErrorMessage(
  error: unknown,
  t: (key: TranslationKey) => string,
): string {
  if (error instanceof StrutHttpError) {
    if (error.code === "NOT_FOUND") {
      return error.message;
    }
    const key = `error.${error.code}`;
    return isTranslationKey(key) ? t(key) : error.message;
  }
  return error instanceof Error ? error.message : t("error.INTERNAL_ERROR");
}

export function createStrutFetchClient(
  options: CreateStrutFetchClientOptions,
): StrutApiClient {
  const {
    baseUrl,
    getWorkspaceId,
    setWorkspaceId,
    onTenantMismatch,
    beforeSwitchWorkspace,
  } = options;

  async function parseErrorPayload(
    res: Response,
  ): Promise<ApiError["error"] | undefined> {
    try {
      const json = (await res.json()) as Partial<ApiError>;
      return json?.error;
    } catch {
      return undefined;
    }
  }

  async function toHttpError(res: Response): Promise<StrutHttpError> {
    const payload = await parseErrorPayload(res);
    if (res.status === 409 && payload?.code === "TENANT_MISMATCH") {
      setWorkspaceId(null);
      onTenantMismatch?.();
    }
    const fallbackCode = res.status === 401 ? "UNAUTHORIZED" : "INTERNAL_ERROR";
    return new StrutHttpError(
      res.status,
      payload?.code ?? fallbackCode,
      payload?.message ?? res.statusText,
      payload?.fieldErrors,
    );
  }

  async function apiResult<T>(
    path: string,
    init?: RequestInit,
  ): Promise<Result<T, StrutHttpError>> {
    const wsId = getWorkspaceId();
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(wsId && shouldAttachWorkspaceHeader(path)
          ? { "X-Workspace-Id": wsId }
          : {}),
        ...init?.headers,
      },
    });
    if (!res.ok) return err(await toHttpError(res));
    if (res.status === 204) return ok(undefined as T);
    return ok((await res.json()) as T);
  }

  async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
    return unwrapResult(await apiResult<T>(path, init));
  }

  const json = (method: string, body?: unknown): RequestInit => ({
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const sig = (opts?: RequestOpts): RequestInit | undefined =>
    opts?.signal ? { signal: opts.signal } : undefined;

  const get = <T>(path: string, opts?: RequestOpts) =>
    apiRequest<T>(path, sig(opts));
  const getQ = <T>(
    path: string,
    query: Record<string, unknown>,
    opts?: RequestOpts,
  ) => apiRequest<T>(`${path}${toQueryString(query)}`, sig(opts));
  const post = <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, json("POST", body));
  const patch = <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, json("PATCH", body));
  const put = <T>(path: string, body: unknown) =>
    apiRequest<T>(path, json("PUT", body));
  const del = <T>(path: string) => apiRequest<T>(path, { method: "DELETE" });
  const postSub = <T>(base: string, id: string, body?: unknown) =>
    apiRequest<T>(`${base}/${id}`, json("POST", body));
  const patchSub = <T>(base: string, id: string, body: unknown) =>
    apiRequest<T>(`${base}/${id}`, json("PATCH", body));
  const putSub = <T>(base: string, id: string, body: unknown) =>
    apiRequest<T>(`${base}/${id}`, json("PUT", body));
  const delSub = <T>(base: string, id: string) =>
    apiRequest<T>(`${base}/${id}`, { method: "DELETE" });

  const records = "/api/records";
  const users = "/api/users";
  const groups = "/api/groups";
  const rbac = "/api/rbac";
  const profile = "/api/profile";
  const settings = "/api/settings";
  const notifications = "/api/notifications";
  const webhooks = "/api/webhooks";

  const getSub = <T>(base: string, id: string, opts?: RequestOpts) =>
    get<T>(`${base}/${id}`, opts);

  return {
    getMe: async (opts) => {
      const me = await apiRequest<Awaited<ReturnType<StrutApiClient["getMe"]>>>(
        "/api/auth/me",
        sig(opts),
      );
      setWorkspaceId(me.activeWorkspace.id);
      return me;
    },
    listRecords: (q, opts) => getQ(records, q, opts),
    createRecord: (input) => post(records, input),
    updateRecord: (id, input) => patchSub(records, id, input),
    bulkRecords: (input) => post(`${records}/bulk`, input),
    listUsers: (q, opts) => getQ(users, q, opts),
    createUser: (input) => post(users, input),
    updateUser: (id, input) => patchSub(users, id, input),
    updateUserStatus: (id, status) =>
      patchSub(users, `${id}/status`, { status }),
    assignUserRoles: (id, roleIds) => putSub(users, `${id}/roles`, { roleIds }),
    assignUserGroups: (id, groupIds) =>
      putSub(users, `${id}/groups`, { groupIds }),
    resetUserPassword: (id, newPassword) =>
      postSub(users, `${id}/reset-password`, { newPassword }),
    removeUserMembership: (id) => delSub(users, id),
    listGroups: (opts) => get(groups, opts),
    createGroup: (input) => post(groups, input),
    updateGroup: (id, input) => patchSub(groups, id, input),
    deleteGroup: (id) => delSub(groups, id),
    setGroupMembers: (id, userIds) =>
      putSub(groups, `${id}/members`, { userIds }),
    setGroupRoles: (id, roleIds) => putSub(groups, `${id}/roles`, { roleIds }),
    listRbac: (opts) => get(rbac, opts),
    createRole: (input) => post(`${rbac}/roles`, input),
    updateRole: (id, input) => patchSub(`${rbac}/roles`, id, input),
    updateRolePermissions: (id, permissions) =>
      putSub(`${rbac}/roles`, `${id}/permissions`, { permissions }),
    deleteRole: (id) => delSub(`${rbac}/roles`, id),
    updateProfile: (input) => patch(profile, input),
    changePassword: (input) => post(`${profile}/password`, input),
    listSessions: (opts) => get(`${profile}/sessions`, opts),
    revokeSession: (id) => delSub(`${profile}/sessions`, id),
    listAudit: (q, opts) => getQ("/api/audit", q, opts),
    getPublicSettings: (opts) => get(`${settings}/public`, opts),
    getSettings: (opts) => get(settings, opts),
    updateSettings: (input) => patch(settings, input),
    listNotifications: (query, opts) =>
      getQ(
        notifications,
        {
          scope: query?.scope,
          category: query?.category,
          unreadOnly: query?.unreadOnly || undefined,
          includeArchived: query?.includeArchived || undefined,
          page: query?.page,
          pageSize: query?.pageSize,
        },
        opts,
      ),
    markNotificationRead: (id) => postSub(notifications, `${id}/read`),
    markNotificationUnread: (id) => postSub(notifications, `${id}/unread`),
    archiveNotification: (id) => postSub(notifications, `${id}/archive`),
    snoozeNotification: (id, preset) =>
      postSub(notifications, `${id}/snooze`, { preset }),
    deleteNotification: (id) => delSub(notifications, id),
    markAllNotificationsRead: () => post(`${notifications}/read-all`),
    clearReadNotifications: () => del(`${notifications}/read`),
    getRecord: (id, opts) => getSub(records, id, opts),
    getApproval: (id, opts) => getSub("/api/approvals", id, opts),
    getAuditEntry: (id, opts) => getSub("/api/audit", id, opts),
    getWebhook: (id, opts) => getSub(webhooks, id, opts),
    listRecordComments: (recordId, opts) =>
      get(`${records}/${recordId}/comments`, opts),
    createRecordComment: (recordId, input) =>
      post(`${records}/${recordId}/comments`, input),
    listSavedViews: (opts) => get(`${records}/views`, opts),
    createSavedView: (input) => post(`${records}/views`, input),
    deleteSavedView: (id) => delSub(`${records}/views`, id),
    importRecords: (input) => post(`${records}/import`, input),
    bulkUserStatus: (input) => post(`${users}/bulk-status`, input),
    cloneRole: (id) => post(`${rbac}/roles/${id}/clone`),
    listApiKeys: (opts) => get(`${settings}/api-keys`, opts),
    createApiKey: (input) => post(`${settings}/api-keys`, input),
    revokeApiKey: (id) => delSub(`${settings}/api-keys`, id),
    revokeOtherSessions: () => del(`${profile}/sessions`),
    getNotificationPrefs: (opts) => get(`${profile}/notification-prefs`, opts),
    updateNotificationPrefs: (input) =>
      patch(`${profile}/notification-prefs`, input),
    listWorkspaces: (opts) => get("/api/workspaces", opts),
    switchWorkspace: async (workspaceId) => {
      await beforeSwitchWorkspace?.();
      const me = await apiRequest<
        Awaited<ReturnType<StrutApiClient["switchWorkspace"]>>
      >("/api/workspaces/switch", json("POST", { workspaceId }));
      setWorkspaceId(me.activeWorkspace.id);
      return me;
    },
    createWorkspace: (input) => post("/api/workspaces", input),
    updateWorkspace: (id, input) => patchSub("/api/workspaces", id, input),
    listApprovals: (params, opts) => getQ("/api/approvals", params ?? {}, opts),
    createApproval: (input) => post("/api/approvals", input),
    decideApproval: (id, input) =>
      postSub("/api/approvals", `${id}/decide`, input),
    listWebhooks: (workspaceId, opts) =>
      get(
        `${webhooks}${workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ""}`,
        opts,
      ),
    createWebhook: (input) => post(webhooks, input),
    updateWebhook: (id, input) => patchSub(webhooks, id, input),
    deleteWebhook: (id) => delSub(webhooks, id),
    rotateWebhookSecret: (id) => postSub(webhooks, `${id}/rotate-secret`),
    sendTestWebhook: (id) => postSub(webhooks, `${id}/test`),
    listWebhookDeliveries: (endpointId, opts) =>
      get(`${webhooks}/${endpointId}/deliveries`, opts),
    replayWebhookDelivery: (deliveryId) =>
      post(`/api/webhooks/deliveries/${deliveryId}/replay`),
    getOverviewAnalytics: (params, opts) =>
      getQ("/api/analytics/overview", params, opts),
    simulateRbac: (input) => post(`${rbac}/simulate`, input),
    getNavigation: (opts) => get("/api/navigation", opts),
    saveWorkspaceNavigation: (config) =>
      put("/api/navigation/workspace", config),
    resetWorkspaceNavigation: () => del("/api/navigation/workspace"),
    savePersonalNavigation: (override) =>
      put("/api/navigation/personal", override),
    resetPersonalNavigation: () => del("/api/navigation/personal"),
  };
}

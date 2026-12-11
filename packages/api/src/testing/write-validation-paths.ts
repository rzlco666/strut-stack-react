import type { ApiCallExpect } from "./http";
import { TEST_INVALID_WORKSPACE_NAV_BODIES } from "./suite-fixtures";

const expectGet400 = (path: string): ApiCallExpect => ({
  path,
  expectStatus: 400,
});
const expectEmptyBody400 = (
  path: string,
  method: "POST" | "PATCH",
): ApiCallExpect => ({ path, method, body: {}, expectStatus: 400 });

export const MAINTENANCE_MEMBER_BLOCKED_CALLS: readonly ApiCallExpect[] = [
  {
    path: "/api/records",
    expectStatus: 503,
    expectErrorCode: "MAINTENANCE_MODE",
  },
  {
    path: "/api/settings",
    method: "PATCH",
    body: { allowPublicSignUp: false },
    expectStatus: 503,
    expectErrorCode: "MAINTENANCE_MODE",
  },
];

export const WORKSPACE_HEADER_GUARD_CALLS: readonly ApiCallExpect[] = [
  { path: "/api/records", workspaceId: "  ws_acme  ", expectStatus: 200 },
  {
    path: "/api/records",
    workspaceId: "ws_nova",
    expectStatus: 409,
    expectErrorCode: "TENANT_MISMATCH",
  },
  {
    path: "/api/settings",
    method: "PATCH",
    workspaceId: "ws_nova",
    body: { allowPublicSignUp: false },
    expectStatus: 409,
  },
  { path: "/api/records", workspaceId: "ws_karya", expectStatus: 403 },
  { path: "/api/me", expectStatus: 200 },
  { path: "/api/records", workspaceId: "ws_acme", expectStatus: 200 },
];

export const STANDARD_INVALID_LIST_QUERY_PATHS = [
  "/api/users?page=0",
  "/api/users?page=not-a-page",
  "/api/users?pageSize=999",
  "/api/users?status=not-a-status",
  "/api/records?page=0",
  "/api/records?pageSize=999",
  "/api/records?status=not-a-status",
  "/api/records?sort=evil.drop",
  "/api/records?priority=bogus",
  "/api/records?category=bogus",
  "/api/audit?page=0",
  "/api/audit?severity=bogus",
  "/api/audit?pageSize=999",
  "/api/audit?dateFrom=not-a-date",
  "/api/audit?dateFrom=2026-10-03&dateTo=2026-10-01",
  "/api/records?dateFrom=2026-10-03&dateTo=2026-10-01",
  "/api/audit?resource=%20%20%20",
  "/api/users?search=%20%20%20",
  "/api/notifications?page=0",
  "/api/notifications?scope=bogus",
  "/api/notifications?category=bogus",
  "/api/notifications?pageSize=200",
  "/api/notifications?unreadOnly=bogus",
  "/api/notifications?includeArchived=bogus",
  "/api/analytics/overview?range=bogus",
  "/api/approvals?status=not-a-status",
] as const;

export const STANDARD_EMPTY_POST_PATHS = [
  "/api/groups",
  "/api/records",
  "/api/records/import",
  "/api/records/bulk",
  "/api/records/rec_acm_001/comments",
  "/api/records/views",
  "/api/webhooks",
  "/api/approvals",
  "/api/rbac/roles",
  "/api/rbac/simulate",
  "/api/users",
  "/api/users/bulk-status",
  "/api/users/usr_acme_ops/reset-password",
  "/api/workspaces",
  "/api/workspaces/switch",
  "/api/approvals/apr_acme_01/decide",
  "/api/settings/api-keys",
  "/api/profile/password",
  "/api/notifications/ntf_seed_acme/snooze",
] as const;

export const NOOP_PATCH_PATHS = [
  "/api/users/usr_acme_ops",
  "/api/records/rec_acm_001",
  "/api/groups/grp_acme_ops",
  "/api/rbac/roles/role_acme_member",
  "/api/workspaces/ws_acme",
  "/api/webhooks/wh_acme_01",
  "/api/profile",
  "/api/settings",
] as const;

export const BULK_INVALID_POST_CALLS = [
  {
    path: "/api/users/bulk-status",
    body: { ids: ["  "], status: "suspended" as const },
  },
  {
    path: "/api/users/bulk-status",
    body: { ids: [] as string[], status: "suspended" as const },
  },
  {
    path: "/api/records/bulk",
    body: { ids: ["   "], action: "delete" as const },
  },
  {
    path: "/api/records/bulk",
    body: { ids: [] as string[], action: "delete" as const },
  },
  {
    path: "/api/records/bulk",
    body: { ids: ["rec_acm_001"], action: "setStatus" as const },
    errorCode: "VALIDATION_ERROR" as const,
  },
  {
    path: "/api/notifications/ntf_seed_acme/snooze",
    body: { preset: "bogus" as const },
    errorCode: "VALIDATION_ERROR" as const,
  },
] as const;

export const LIKE_SEARCH_LIST_PATHS = [
  "/api/users?pageSize=10",
  "/api/records?pageSize=10",
  "/api/audit?pageSize=10",
] as const;

export const SYSTEM_ROLE_PROTECTED_CALLS = [
  {
    path: "/api/rbac/roles/role_acme_tenant_admin",
    method: "DELETE" as const,
  },
  {
    path: "/api/rbac/roles/role_acme_tenant_admin/permissions",
    method: "PUT" as const,
    body: { permissions: ["records:read"] },
  },
] as const;

/** `createCsrfOriginGuard` mounts on `/api/*`; cross-site/origin rules are in `api-lib.test.ts`. */
const CSRF_MUTATION_CALLS = [
  { method: "POST", path: "/api/records" },
  { method: "PATCH", path: "/api/records/rec_acm_001" },
  { method: "DELETE", path: "/api/records/rec_acm_001" },
  { method: "POST", path: "/api/groups" },
  { method: "PUT", path: "/api/navigation/workspace" },
  { method: "DELETE", path: "/api/navigation/personal" },
  { method: "PATCH", path: "/api/settings" },
  { method: "POST", path: "/api/rbac/roles" },
  {
    method: "PUT",
    path: "/api/rbac/roles/role_csrf_probe/permissions",
  },
  { method: "DELETE", path: "/api/rbac/roles/role_csrf_probe" },
  { method: "POST", path: "/api/workspaces/switch" },
  { method: "POST", path: "/api/notifications/ntf_seed_acme/read" },
] as const;

/** Matrix uses `sec-fetch-site` only; evil `origin` probed once in `apiExpectStandardWriteValidation`. */
const CSRF_EVIL_HEADERS = [{ "sec-fetch-site": "cross-site" }] as const;

export const CSRF_BLOCKED_CALLS = CSRF_MUTATION_CALLS.flatMap((call) =>
  CSRF_EVIL_HEADERS.map((headers) => ({
    path: call.path,
    method: call.method,
    body: {},
    headers,
    expectStatus: 403 as const,
  })),
);

export const INVALID_WORKSPACE_NAV_API_CALLS: readonly ApiCallExpect[] =
  TEST_INVALID_WORKSPACE_NAV_BODIES.map((body) => ({
    path: "/api/navigation/workspace",
    method: "PUT",
    body,
    expectStatus: 400,
  }));

export const STANDARD_WRITE_VALIDATION_CALLS: readonly ApiCallExpect[] = [
  ...STANDARD_INVALID_LIST_QUERY_PATHS.map(expectGet400),
  ...NOOP_PATCH_PATHS.map((path) => expectEmptyBody400(path, "PATCH")),
  ...STANDARD_EMPTY_POST_PATHS.filter((path) => path !== "/api/records").map(
    (path) => expectEmptyBody400(path, "POST"),
  ),
  {
    path: "/api/navigation/personal",
    method: "PUT",
    body: {},
    expectStatus: 400,
  },
  ...BULK_INVALID_POST_CALLS.map((call) => ({
    path: call.path,
    method: "POST",
    body: call.body,
    expectStatus: 400,
    ...("errorCode" in call ? { expectErrorCode: call.errorCode } : {}),
  })),
  ...SYSTEM_ROLE_PROTECTED_CALLS.map((call) => ({
    path: call.path,
    method: call.method,
    expectStatus: 400,
    expectErrorCode: "SYSTEM_ROLE_PROTECTED",
    ...("body" in call ? { body: call.body } : {}),
  })),
];

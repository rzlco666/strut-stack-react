import { expect } from "bun:test";
import type { SeedLoginAlias } from "@strut/db/seed-data";
import type { AppType } from "./http";
import { apiExpectCalls, apiJson } from "./http";
import { signInSeed, withWorkspaceMaintenanceEnabled } from "./sign-in-helpers";
import { testAcmeRecordBody } from "./suite-fixtures";
import {
  CSRF_BLOCKED_CALLS,
  INVALID_WORKSPACE_NAV_API_CALLS,
  LIKE_SEARCH_LIST_PATHS,
  MAINTENANCE_MEMBER_BLOCKED_CALLS,
  STANDARD_WRITE_VALIDATION_CALLS,
  WORKSPACE_HEADER_GUARD_CALLS,
} from "./write-validation-paths";

export {
  MAINTENANCE_MEMBER_BLOCKED_CALLS,
  STANDARD_EMPTY_POST_PATHS,
  STANDARD_INVALID_LIST_QUERY_PATHS,
} from "./write-validation-paths";

/** Requires a tenant admin or platform admin cookie (workspace nav PUT + RBAC guards). */
export async function apiExpectStandardWriteValidation(
  app: AppType,
  cookie: string,
): Promise<void> {
  await apiExpectCalls(app, cookie, STANDARD_WRITE_VALIDATION_CALLS);
  const { data: recordsPost } = await apiJson<{
    error: { code: string; fieldErrors?: Record<string, string[]> };
  }>(app, "/api/records", {
    method: "POST",
    cookie,
    body: {},
    expectStatus: 400,
  });
  expect(recordsPost.error.code).toBe("VALIDATION_ERROR");
  expect(recordsPost.error.fieldErrors).toBeDefined();
  await apiExpectCalls(app, cookie, [
    ...CSRF_BLOCKED_CALLS,
    {
      path: "/api/records",
      method: "POST",
      body: {},
      headers: { origin: "https://evil.example" },
      expectStatus: 403,
      expectErrorCode: "CSRF_ORIGIN_MISMATCH",
    },
    ...INVALID_WORKSPACE_NAV_API_CALLS,
  ]);
}

export async function apiExpectMaintenanceBlocksSeedMember(
  app: AppType,
  adminCookie: string,
  memberSeed: SeedLoginAlias,
  options?: { restorePublicSignUp?: boolean },
): Promise<void> {
  await withWorkspaceMaintenanceEnabled(
    app,
    adminCookie,
    async () => {
      const memberCookie = await signInSeed(app, memberSeed);
      await apiExpectCalls(app, memberCookie, MAINTENANCE_MEMBER_BLOCKED_CALLS);
    },
    options,
  );
}

export async function apiExpectWorkspaceHeaderGuards(
  app: AppType,
  cookie: string,
): Promise<void> {
  const whitespaceHeader = await app.request("/api/records", {
    headers: { cookie, "X-Workspace-Id": "   " },
  });
  expect(whitespaceHeader.status).toBe(200);
  await apiExpectCalls(app, cookie, WORKSPACE_HEADER_GUARD_CALLS);
}

export async function apiExpectLikeSearchMetacharacters(
  app: AppType,
  cookie: string,
): Promise<void> {
  for (const listPath of LIKE_SEARCH_LIST_PATHS) {
    const root = listPath.split("?")[0] ?? listPath;
    const { data: baseline } = await apiJson<{ total: number }>(app, listPath, {
      cookie,
      expectStatus: 200,
    });
    const { data: lonePercent } = await apiJson<{ total: number }>(
      app,
      `${root}?search=${encodeURIComponent("%")}&pageSize=10`,
      { cookie, expectStatus: 200 },
    );
    expect(lonePercent.total).toBeLessThan(baseline.total);
  }
  const tag = `pct-${crypto.randomUUID().slice(0, 8)}`;
  const title = `${tag} 50% done`;
  await apiJson(app, "/api/records", {
    method: "POST",
    cookie,
    expectStatus: 201,
    body: testAcmeRecordBody(title),
  });
  const { data: exact } = await apiJson<{ items: { title: string }[] }>(
    app,
    `/api/records?search=${encodeURIComponent(`${tag} 50%`)}&pageSize=50`,
    { cookie, expectStatus: 200 },
  );
  expect(exact.items.some((r) => r.title === title)).toBe(true);
}

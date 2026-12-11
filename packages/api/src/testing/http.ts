import { expect } from "bun:test";
import type { createStrutApp } from "../kernel/create-strut-app";

export type AppType = ReturnType<typeof createStrutApp>;

export function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  return raw.split(";")[0] ?? "";
}

export type ApiJsonInit = {
  method?: string;
  cookie?: string;
  workspaceId?: string;
  body?: unknown;
  headers?: Record<string, string>;
  expectStatus?: number;
  expectStatusIn?: readonly number[];
};

export type ApiCallExpect = {
  path: string;
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  workspaceId?: string;
  expectStatus: number;
  expectErrorCode?: string;
};

/** JSON API request helper for PGlite integration suites. */
export async function apiJson<T>(
  app: AppType,
  path: string,
  init?: ApiJsonInit,
): Promise<{ status: number; data: T; res: Response }> {
  const headers: Record<string, string> = { ...init?.headers };
  if (init?.cookie) headers.cookie = init.cookie;
  if (init?.workspaceId) {
    headers["X-Workspace-Id"] = init.workspaceId.trim();
  }
  let body: string | undefined;
  if (init?.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  const method = init?.method ?? (body !== undefined ? "POST" : "GET");
  const res = await app.request(path, { method, headers, body });
  if (init?.expectStatus !== undefined) {
    expect(res.status).toBe(init.expectStatus);
  } else if (init?.expectStatusIn !== undefined) {
    expect(init.expectStatusIn).toContain(res.status);
  }
  const data = (await res.json()) as T;
  return { status: res.status, data, res };
}

export async function apiExpectCalls(
  app: AppType,
  cookie: string,
  calls: readonly ApiCallExpect[],
): Promise<void> {
  for (const call of calls) {
    const { data } = await apiJson<{ error?: { code: string } }>(
      app,
      call.path,
      {
        ...(call.method === undefined ? {} : { method: call.method }),
        cookie,
        ...(call.body === undefined ? {} : { body: call.body }),
        ...(call.headers === undefined ? {} : { headers: call.headers }),
        ...(call.workspaceId === undefined
          ? {}
          : { workspaceId: call.workspaceId }),
        expectStatus: call.expectStatus,
      },
    );
    if (call.expectErrorCode !== undefined) {
      expect(data.error?.code).toBe(call.expectErrorCode);
    }
  }
}

export async function apiExpectEmptyPageKeepsTotal(
  app: AppType,
  cookie: string,
  firstPagePath: string,
  emptyPagePath: string,
): Promise<void> {
  const { data: page1 } = await apiJson<{ items: unknown[]; total: number }>(
    app,
    firstPagePath,
    { cookie, expectStatus: 200 },
  );
  const { data: empty } = await apiJson<{ items: unknown[]; total: number }>(
    app,
    emptyPagePath,
    { cookie, expectStatus: 200 },
  );
  expect(empty.items.length).toBe(0);
  expect(empty.total).toBe(page1.total);
}

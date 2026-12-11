import { expect } from "bun:test";
import { type SeedLoginAlias, seedLoginFor } from "@strut/db/seed-data";
import { clearAuthUserCacheForTests } from "../lib/auth-user-cache";
import type { AppType } from "./http";
import { apiJson, extractCookie } from "./http";

/** POST /api/workspaces/switch; optional status assertion for shared PGlite suites. */
export async function switchWorkspace(
  app: AppType,
  cookie: string,
  workspaceId: string,
  expectStatus?: number,
): Promise<Response> {
  const { res } = await apiJson(app, "/api/workspaces/switch", {
    method: "POST",
    cookie,
    body: { workspaceId },
    ...(expectStatus !== undefined ? { expectStatus } : {}),
  });
  return res;
}

export async function signIn(
  app: AppType,
  email: string,
  password: string,
): Promise<{ res: Response; cookie: string }> {
  const res = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { res, cookie: extractCookie(res) };
}

export async function signInExpect(
  app: AppType,
  email: string,
  password: string,
  expectedStatus: number,
): Promise<string> {
  const { res, cookie } = await signIn(app, email, password);
  expect(res.status).toBe(expectedStatus);
  return cookie;
}

export async function signInSeed(
  app: AppType,
  key: SeedLoginAlias,
  expectedStatus = 200,
): Promise<string> {
  const { email, password } = seedLoginFor(key);
  return signInExpect(app, email, password, expectedStatus);
}

export async function signInSeedCredentials(
  app: AppType,
  key: SeedLoginAlias,
): Promise<{ res: Response; cookie: string }> {
  const { email, password } = seedLoginFor(key);
  return signIn(app, email, password);
}

export async function signInAdminWorkspace(
  app: AppType,
  workspaceId: string,
): Promise<string> {
  const cookie = await signInSeed(app, "platformAdmin");
  const sw = await switchWorkspace(app, cookie, workspaceId);
  if (sw.status !== 200) {
    throw new Error(`workspace switch failed: ${sw.status}`);
  }
  return cookie;
}

const REACTIVATE_WORKSPACE_IDS = ["ws_nova", "ws_karya"] as const;

export async function reactivateSeedWorkspaces(
  app: AppType,
  pinWorkspaceId = "ws_acme",
): Promise<string> {
  const cookie = await signInAdminWorkspace(app, pinWorkspaceId);
  for (const id of REACTIVATE_WORKSPACE_IDS) {
    await apiJson(app, `/api/workspaces/${id}`, {
      method: "PATCH",
      cookie,
      body: { status: "active" },
      expectStatus: 200,
    });
  }
  return cookie;
}

export async function setWorkspaceMaintenance(
  app: AppType,
  cookie: string,
  maintenanceMode: boolean,
  options?: { restorePublicSignUp?: boolean },
): Promise<void> {
  await apiJson(app, "/api/settings", {
    method: "PATCH",
    cookie,
    body: { maintenanceMode },
    expectStatus: 200,
  });
  if (!maintenanceMode && options?.restorePublicSignUp) {
    await apiJson(app, "/api/settings", {
      method: "PATCH",
      cookie,
      body: { allowPublicSignUp: true },
      expectStatus: 200,
    });
  }
  clearAuthUserCacheForTests();
}

export async function withWorkspaceMaintenanceEnabled(
  app: AppType,
  adminCookie: string,
  run: () => Promise<void>,
  options?: { restorePublicSignUp?: boolean },
): Promise<void> {
  await setWorkspaceMaintenance(app, adminCookie, true);
  try {
    await run();
  } finally {
    await setWorkspaceMaintenance(app, adminCookie, false, options);
  }
}

export async function resetPublicSignupPolicySeed(app: AppType): Promise<void> {
  const cookie = await signInAdminWorkspace(app, "ws_acme");
  await apiJson(app, "/api/settings", {
    method: "PATCH",
    cookie,
    body: { allowPublicSignUp: true },
  });
  await switchWorkspace(app, cookie, "ws_nova");
  await apiJson(app, "/api/settings", {
    method: "PATCH",
    cookie,
    body: { allowPublicSignUp: false },
  });
}

import type { StrutDb } from "@strut/db";
import { createPgliteDb } from "@strut/db/pglite";
import { createStrutApp } from "../kernel/create-strut-app";
import type { StrutAppOptions } from "../kernel/module";
import { clearAuthUserCacheForTests } from "../lib/auth-user-cache";
import type { ApiEnv } from "../lib/env";
import { clearPendingSignupWorkspacesForTests } from "../lib/workspace-security-policy";
import { createStandardModuleRegistry } from "../modules/registry";
import type { AppType } from "./http";

/** For long `withTestApp` cases when using `bun test --test-name-pattern` (5s default). */
export const HEAVY_PG_HTTP_MS = 20_000;

export const TEST_API_ENV: ApiEnv = {
  NODE_ENV: "test",
  PORT: 3001,
  WEB_ORIGIN: "http://localhost:5173",
  DATABASE_URL: "postgresql://pglite/local",
  BETTER_AUTH_SECRET: "test-secret-key-at-least-32-chars!!",
  BETTER_AUTH_URL: "http://localhost:3001",
};

function openSeededTestPglite() {
  return createPgliteDb({ seed: true, templateCache: true });
}

export function createAppForDb(
  db: StrutDb,
  options?: Omit<StrutAppOptions, "db" | "env" | "store">,
): AppType {
  return createStrutApp({
    db,
    env: TEST_API_ENV,
    ...options,
    modules: options?.modules ?? createStandardModuleRegistry(),
    requestTenantTransaction: options?.requestTenantTransaction ?? true,
  });
}

export async function createTestApp() {
  const handle = await openSeededTestPglite();
  return { app: createAppForDb(handle.db), db: handle.db, close: handle.close };
}

/** Isolated PGlite app; always closes in `finally`. */
export async function withTestApp(
  fn: (ctx: { app: AppType; db: StrutDb }) => Promise<void>,
  options?: Omit<StrutAppOptions, "db" | "env" | "store">,
): Promise<void> {
  const handle = await openSeededTestPglite();
  const app = createAppForDb(handle.db, options);
  try {
    clearPendingSignupWorkspacesForTests();
    clearAuthUserCacheForTests();
    await fn({ app, db: handle.db });
  } finally {
    clearPendingSignupWorkspacesForTests();
    clearAuthUserCacheForTests();
    await handle.close();
  }
}

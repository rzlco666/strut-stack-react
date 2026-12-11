import { afterAll, beforeAll, beforeEach } from "bun:test";
import type { StrutDb } from "@strut/db";
import { clearPendingSignupWorkspacesForTests } from "../lib/workspace-security-policy";
import type { AppType } from "./http";
import { createTestApp } from "./test-app-factory";

export type PgliteTestHooks = {
  app: { current: AppType | null };
  close: { current: (() => Promise<void>) | null };
  db?: { current: StrutDb | null };
};

export function createPgliteTestHooks(): PgliteTestHooks {
  return {
    app: { current: null },
    close: { current: null },
    db: { current: null },
  };
}

export function requirePgliteApp(hooks: PgliteTestHooks): AppType {
  const app = hooks.app.current;
  if (!app) throw new Error("PGlite test app not initialized");
  return app;
}

export function requirePgliteDb(hooks: PgliteTestHooks): StrutDb {
  const db = hooks.db?.current;
  if (!db) throw new Error("PGlite test db not initialized");
  return db;
}

type PgliteSuiteCtx = {
  testApp: () => AppType;
  testDb: () => StrutDb;
};

let pgliteSuiteCtx: PgliteSuiteCtx | null = null;

export function bindPgliteApp(hooks: PgliteTestHooks) {
  pgliteSuiteCtx = {
    testApp: () => requirePgliteApp(hooks),
    testDb: () => requirePgliteDb(hooks),
  };
  beforeEach(() => {
    clearPendingSignupWorkspacesForTests();
  });
  beforeAll(async () => {
    const h = await createTestApp();
    hooks.app.current = h.app;
    hooks.close.current = h.close;
    if (hooks.db) {
      hooks.db.current = h.db;
    }
  });
  afterAll(async () => {
    if (hooks.close.current) {
      await hooks.close.current();
    }
    hooks.app.current = null;
    hooks.close.current = null;
    if (hooks.db) {
      hooks.db.current = null;
    }
  });
}

export function testApp(): AppType {
  if (!pgliteSuiteCtx) {
    throw new Error("PGlite suite host not installed");
  }
  return pgliteSuiteCtx.testApp();
}

export function testDb(): StrutDb {
  if (!pgliteSuiteCtx) {
    throw new Error("PGlite suite host not installed");
  }
  return pgliteSuiteCtx.testDb();
}

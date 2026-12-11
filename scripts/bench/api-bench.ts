import type { StrutDb } from "@strut/db";
import * as schema from "@strut/db/schema";
import { seedLoginFor } from "@strut/db/seed-data";
import { drizzle } from "drizzle-orm/node-postgres";
import { createStrutApp } from "../../packages/api/src/kernel/create-strut-app";
import type { ApiEnv } from "../../packages/api/src/lib/env";
import { createStandardModuleRegistry } from "../../packages/api/src/modules/registry";
import { extractCookie } from "../../packages/api/src/testing/http";
import { createCountingPool } from "./counting-pool";

export type ApiBenchSample = {
  listRoundTrips: number;
  listMs: number;
  patchRoundTrips: number;
  patchMs: number;
};

export type ApiBenchResult = ApiBenchSample & {
  meColdRoundTrips: number;
  meColdMs: number;
  meWarmRoundTrips: number;
  meWarmMs: number;
  notificationsRoundTrips: number;
  notificationsMs: number;
  analyticsRoundTrips: number;
  analyticsMs: number;
  workspacesRoundTrips: number;
  workspacesMs: number;
  usersRoundTrips: number;
  usersMs: number;
  requestTx: ApiBenchSample;
  skipped: boolean;
  reason?: string;
};

type BenchCounter = { count: number; reset(): void };

async function benchProtectedRoutes(
  app: ReturnType<typeof createStrutApp>,
  cookie: string,
  counter: BenchCounter,
): Promise<ApiBenchSample | { error: string }> {
  counter.reset();
  const t0 = performance.now();
  const list = await app.request("/api/records?page=1&pageSize=10", {
    headers: { cookie },
  });
  const listMs = performance.now() - t0;
  const listRoundTrips = counter.count;
  if (list.status !== 200) {
    return { error: `list status ${list.status}` };
  }

  const listBody = (await list.json()) as { items: { id: string }[] };
  const patchId = listBody.items[0]?.id;
  if (!patchId) {
    return { listRoundTrips, listMs, patchRoundTrips: 0, patchMs: 0 };
  }

  counter.reset();
  const patchT0 = performance.now();
  const patch = await app.request(`/api/records/${patchId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ notes: "api-bench" }),
  });
  const patchMs = performance.now() - patchT0;
  const patchRoundTrips = counter.count;
  if (patch.status !== 200) {
    return { error: `patch status ${patch.status}` };
  }
  return { listRoundTrips, listMs, patchRoundTrips, patchMs };
}

function buildBenchEnv(url: string): ApiEnv {
  return {
    NODE_ENV: "test",
    PORT: 3001,
    WEB_ORIGIN: "http://localhost:5173",
    DATABASE_URL: url,
    BETTER_AUTH_SECRET:
      process.env.BETTER_AUTH_SECRET ?? "test-secret-key-at-least-32-chars!!",
    BETTER_AUTH_URL: "http://localhost:3001",
  };
}

function createBenchApp(db: StrutDb, requestTenantTransaction: boolean) {
  return createStrutApp({
    db,
    modules: createStandardModuleRegistry(),
    env: buildBenchEnv(process.env.DATABASE_URL ?? ""),
    requestTenantTransaction,
  });
}

export async function benchApiRoundTrips(): Promise<ApiBenchResult> {
  const url = process.env.DATABASE_URL;
  const empty: ApiBenchResult = {
    listRoundTrips: 0,
    listMs: 0,
    patchRoundTrips: 0,
    patchMs: 0,
    meColdRoundTrips: 0,
    meColdMs: 0,
    meWarmRoundTrips: 0,
    meWarmMs: 0,
    notificationsRoundTrips: 0,
    notificationsMs: 0,
    analyticsRoundTrips: 0,
    analyticsMs: 0,
    workspacesRoundTrips: 0,
    workspacesMs: 0,
    usersRoundTrips: 0,
    usersMs: 0,
    requestTx: {
      listRoundTrips: 0,
      listMs: 0,
      patchRoundTrips: 0,
      patchMs: 0,
    },
    skipped: true,
    reason: "Set DATABASE_URL and RUN_PG_TESTS=1",
  };
  if (!url || process.env.RUN_PG_TESTS !== "1") {
    return empty;
  }

  const counter = {
    count: 0,
    reset() {
      this.count = 0;
    },
  };
  const pool = createCountingPool(url, counter);
  const db = drizzle(pool, { schema }) as StrutDb;
  const app = createBenchApp(db, false);

  const login = seedLoginFor("platformAdmin");
  const signIn = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: login.email, password: login.password }),
  });
  if (signIn.status !== 200) {
    await pool.end();
    return { ...empty, reason: `sign-in failed: ${signIn.status}` };
  }
  const cookie = extractCookie(signIn);

  counter.reset();
  const meColdT0 = performance.now();
  const meCold = await app.request("/api/me", { headers: { cookie } });
  const meColdMs = performance.now() - meColdT0;
  const meColdRoundTrips = counter.count;

  counter.reset();
  const meWarmT0 = performance.now();
  const meWarm = await app.request("/api/me", { headers: { cookie } });
  const meWarmMs = performance.now() - meWarmT0;
  const meWarmRoundTrips = counter.count;

  if (meCold.status !== 200 || meWarm.status !== 200) {
    await pool.end();
    return {
      ...empty,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      reason: `me status cold=${meCold.status} warm=${meWarm.status}`,
    };
  }

  counter.reset();
  const notificationsT0 = performance.now();
  const notifications = await app.request(
    "/api/notifications?page=1&pageSize=10",
    { headers: { cookie } },
  );
  const notificationsMs = performance.now() - notificationsT0;
  const notificationsRoundTrips = counter.count;
  if (notifications.status !== 200) {
    await pool.end();
    return {
      ...empty,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      notificationsRoundTrips,
      notificationsMs,
      reason: `notifications status ${notifications.status}`,
    };
  }

  counter.reset();
  const analyticsT0 = performance.now();
  const analytics = await app.request("/api/analytics/overview?range=30d", {
    headers: { cookie },
  });
  const analyticsMs = performance.now() - analyticsT0;
  const analyticsRoundTrips = counter.count;
  if (analytics.status !== 200) {
    await pool.end();
    return {
      ...empty,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      notificationsRoundTrips,
      notificationsMs,
      analyticsRoundTrips,
      analyticsMs,
      reason: `analytics status ${analytics.status}`,
    };
  }

  counter.reset();
  const workspacesT0 = performance.now();
  const workspaces = await app.request("/api/workspaces", {
    headers: { cookie },
  });
  const workspacesMs = performance.now() - workspacesT0;
  const workspacesRoundTrips = counter.count;
  if (workspaces.status !== 200) {
    await pool.end();
    return {
      ...empty,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      notificationsRoundTrips,
      notificationsMs,
      analyticsRoundTrips,
      analyticsMs,
      workspacesRoundTrips,
      workspacesMs,
      reason: `workspaces status ${workspaces.status}`,
    };
  }

  counter.reset();
  const usersT0 = performance.now();
  const usersList = await app.request("/api/users?page=1&pageSize=10", {
    headers: { cookie },
  });
  const usersMs = performance.now() - usersT0;
  const usersRoundTrips = counter.count;
  if (usersList.status !== 200) {
    await pool.end();
    return {
      ...empty,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      notificationsRoundTrips,
      notificationsMs,
      analyticsRoundTrips,
      analyticsMs,
      workspacesRoundTrips,
      workspacesMs,
      usersRoundTrips,
      usersMs,
      reason: `users status ${usersList.status}`,
    };
  }

  const legacy = await benchProtectedRoutes(app, cookie, counter);
  if ("error" in legacy) {
    await pool.end();
    return {
      ...empty,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      notificationsRoundTrips,
      notificationsMs,
      analyticsRoundTrips,
      analyticsMs,
      workspacesRoundTrips,
      workspacesMs,
      usersRoundTrips,
      usersMs,
      reason: legacy.error,
    };
  }

  const txApp = createBenchApp(db, true);
  const requestTx = await benchProtectedRoutes(txApp, cookie, counter);
  await pool.end();

  if ("error" in requestTx) {
    return {
      ...legacy,
      meColdRoundTrips,
      meColdMs,
      meWarmRoundTrips,
      meWarmMs,
      notificationsRoundTrips,
      notificationsMs,
      analyticsRoundTrips,
      analyticsMs,
      workspacesRoundTrips,
      workspacesMs,
      usersRoundTrips,
      usersMs,
      requestTx: {
        listRoundTrips: 0,
        listMs: 0,
        patchRoundTrips: 0,
        patchMs: 0,
      },
      skipped: true,
      reason: requestTx.error,
    };
  }

  return {
    ...legacy,
    meColdRoundTrips,
    meColdMs,
    meWarmRoundTrips,
    meWarmMs,
    notificationsRoundTrips,
    notificationsMs,
    analyticsRoundTrips,
    analyticsMs,
    workspacesRoundTrips,
    workspacesMs,
    usersRoundTrips,
    usersMs,
    requestTx,
    skipped: false,
  };
}

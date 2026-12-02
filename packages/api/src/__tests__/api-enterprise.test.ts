import { describe, expect, it } from "bun:test";
import { createApp } from "../app";
import { MemoryStore } from "../shared/memory-store";

function makeTestApp() {
  return createApp({
    store: new MemoryStore(),
  });
}

async function signInAdmin(app: ReturnType<typeof createApp>) {
  const res = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "platform.admin@strut.dev",
      password: "Admin123!",
    }),
  });
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

describe("@strut/api enterprise modules", () => {
  it("lists workspaces with live quota counts and creates a workspace", async () => {
    const app = makeTestApp();
    const cookie = await signInAdmin(app);

    const listRes = await app.request("/api/workspaces", {
      headers: { cookie },
    });
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as { id: string; usedSeats: number }[];
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(list[0]?.usedSeats).toBeGreaterThanOrEqual(2);

    const createRes = await app.request("/api/workspaces", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({
        name: "EMEA Hub",
        slug: "emea-hub",
        domain: "emea.strut.local",
      }),
    });
    expect(createRes.status).toBe(201);
  });

  it("creates and decides an approval workflow", async () => {
    const app = makeTestApp();
    const mgrRes = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "dimas.hartono@acme.local",
        password: "Member123!",
      }),
    });
    const memberCookie =
      (mgrRes.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    const adminCookie = await signInAdmin(app);

    const createRes = await app.request("/api/approvals", {
      method: "POST",
      headers: { cookie: memberCookie, "content-type": "application/json" },
      body: JSON.stringify({
        title: "Approve test release",
        targetId: "rec_01",
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; status: string };
    expect(created.status).toBe("pending");

    const selfDecide = await app.request(
      `/api/approvals/${created.id}/decide`,
      {
        method: "POST",
        headers: { cookie: memberCookie, "content-type": "application/json" },
        body: JSON.stringify({ decision: "approved" }),
      },
    );
    expect(selfDecide.status).toBe(403);

    const decideRes = await app.request(`/api/approvals/${created.id}/decide`, {
      method: "POST",
      headers: { cookie: adminCookie, "content-type": "application/json" },
      body: JSON.stringify({
        decision: "approved",
        decisionNote: "Verified in test",
      }),
    });
    expect(decideRes.status).toBe(200);
    const decided = (await decideRes.json()) as { status: string };
    expect(decided.status).toBe("approved");

    const reDecide = await app.request(`/api/approvals/${created.id}/decide`, {
      method: "POST",
      headers: { cookie: adminCookie, "content-type": "application/json" },
      body: JSON.stringify({ decision: "rejected" }),
    });
    expect(reDecide.status).toBe(409);
  });

  it("sends HMAC test webhook delivery and replays it", async () => {
    const app = makeTestApp();
    const cookie = await signInAdmin(app);

    const testRes = await app.request("/api/webhooks/wh_acme_01/test", {
      method: "POST",
      headers: { cookie },
    });
    expect(testRes.status).toBe(201);
    const delivery = (await testRes.json()) as {
      id: string;
      success: boolean;
      requestHeaders: Record<string, string>;
    };
    expect(delivery.success).toBe(true);
    expect(delivery.requestHeaders["x-strut-signature"]).toContain("v1=");

    const replayRes = await app.request(
      `/api/webhooks/deliveries/${delivery.id}/replay`,
      { method: "POST", headers: { cookie } },
    );
    expect(replayRes.status).toBe(201);
  });

  it("computes overview analytics and simulates RBAC policy", async () => {
    const app = makeTestApp();
    const cookie = await signInAdmin(app);

    const analyticsRes = await app.request(
      "/api/analytics/overview?range=30d&workspaceId=all",
      { headers: { cookie } },
    );
    expect(analyticsRes.status).toBe(200);
    const analytics = (await analyticsRes.json()) as {
      kpis: { totalRecords: number; pendingApprovals: number };
    };
    expect(analytics.kpis.totalRecords).toBeGreaterThan(0);
    expect(analytics.kpis.pendingApprovals).toBeGreaterThan(0);

    const simRes = await app.request("/api/rbac/simulate", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({
        userId: "usr_platform_admin",
        permission: "approvals:decide",
      }),
    });
    expect(simRes.status).toBe(200);
    const sim = (await simRes.json()) as { allowed: boolean };
    expect(sim.allowed).toBe(true);

    const denyRes = await app.request("/api/rbac/simulate", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({
        userId: "usr_acme_ops",
        permission: "rbac:manage",
      }),
    });
    expect(denyRes.status).toBe(200);
    const deny = (await denyRes.json()) as { allowed: boolean };
    expect(deny.allowed).toBe(false);

    const badSim = await app.request("/api/rbac/simulate", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ userId: "", permission: "" }),
    });
    expect(badSim.status).toBe(400);

    const swNova = await app.request("/api/workspaces/switch", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ workspaceId: "ws_nova" }),
    });
    expect(swNova.status).toBe(200);

    const wsRecs = await app.request("/api/records?pageSize=10", {
      headers: { cookie },
    });
    expect(wsRecs.status).toBe(200);
    const wsBody = (await wsRecs.json()) as {
      items: { workspaceId: string }[];
    };
    expect(wsBody.items.length).toBeGreaterThan(0);
    expect(wsBody.items.every((r) => r.workspaceId === "ws_nova")).toBe(true);

    const meRes = await app.request("/api/me", { headers: { cookie } });
    expect(meRes.headers.get("cache-control")).toBe("no-store");
    const pubRes = await app.request("/api/settings/public");
    expect(pubRes.headers.get("cache-control")).toBe("public, max-age=30");
  });
});

import { describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { createApp } from "../app";
import { MemoryStore } from "../shared/memory-store";

async function loginAs(
  app: ReturnType<typeof createApp>,
  email: string,
  password: string,
) {
  const res = await app.request("/api/auth/sign-in/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  expect(res.status).toBe(200);
  const raw = res.headers.get("set-cookie") ?? "";
  return raw.split(";")[0] ?? "";
}

describe("Wave 1 Enterprise Regression Suite", () => {
  test("Audit filters (action, targetId, dateFrom, dateTo) & IP capture", async () => {
    const app = createApp({ store: new MemoryStore() });
    const cookie = await loginAs(app, "platform.admin@strut.dev", "Admin123!");

    const createRec = await app.request("/api/records", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.42",
        cookie,
      },
      body: JSON.stringify({
        title: "Audit Filter Target",
        status: "active",
        priority: "medium",
        category: "operations",
        ownerName: "Ops",
        amountCents: 1000,
      }),
    });
    expect(createRec.status).toBe(201);
    const rec = (await createRec.json()) as { id: string };

    const today = new Date().toISOString().slice(0, 10);
    const auditRes = await app.request(
      `/api/audit?action=records.create&targetId=${rec.id}&dateFrom=${today}&dateTo=${today}`,
      { headers: { cookie } },
    );
    expect(auditRes.status).toBe(200);
    const auditBody = (await auditRes.json()) as {
      items: { action: string; targetId: string; ipAddress: string | null }[];
    };
    expect(auditBody.items.length).toBeGreaterThanOrEqual(1);
    expect(auditBody.items[0]?.targetId).toBe(rec.id);
    expect(auditBody.items[0]?.ipAddress).toBe("203.0.113.42");
  });

  test("Webhooks: full 64-char HMAC-SHA256 on emitEvent & replay, 404 on deleted endpoint", async () => {
    const app = createApp({ store: new MemoryStore() });
    const cookie = await loginAs(app, "platform.admin@strut.dev", "Admin123!");

    const createWh = await app.request("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        name: "Wave1 Hook",
        url: "https://example.com/hook",
        events: ["records.created"],
      }),
    });
    expect(createWh.status).toBe(201);
    const wh = (await createWh.json()) as {
      id: string;
      secret: string;
    };

    const recRes = await app.request("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        title: "Webhook Trigger Record",
        status: "active",
        priority: "high",
        category: "operations",
        ownerName: "Ops",
        amountCents: 2500,
      }),
    });
    expect(recRes.status).toBe(201);

    const delivRes = await app.request(`/api/webhooks/${wh.id}/deliveries`, {
      headers: { cookie },
    });
    expect(delivRes.status).toBe(200);
    const deliveries = (await delivRes.json()) as {
      id: string;
      requestHeaders: Record<string, string> | null;
      payload: Record<string, unknown>;
    }[];
    expect(deliveries.length).toBeGreaterThanOrEqual(1);
    const sigHeader =
      deliveries[0]?.requestHeaders?.["x-strut-signature"] ?? "";
    const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(sigHeader);
    expect(match).not.toBeNull();
    if (match) {
      const expected = createHmac("sha256", wh.secret)
        .update(`${match[1]}.${JSON.stringify(deliveries[0]?.payload)}`)
        .digest("hex");
      expect(match[2]).toBe(expected);
    }

    const delWh = await app.request(`/api/webhooks/${wh.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    expect(delWh.status).toBe(200);

    const replayRes = await app.request(
      `/api/webhooks/deliveries/${deliveries[0]?.id}/replay`,
      { method: "POST", headers: { cookie } },
    );
    expect(replayRes.status).toBe(404);
  });

  test("Approvals: notifies approvers with deeplink & applies whitelisted payloadAfter to record", async () => {
    const app = createApp({ store: new MemoryStore() });
    const adminCookie = await loginAs(
      app,
      "platform.admin@strut.dev",
      "Admin123!",
    );
    const managerCookie = await loginAs(
      app,
      "acme.admin@strut.dev",
      "Admin123!",
    );

    const recRes = await app.request("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: managerCookie },
      body: JSON.stringify({
        title: "Before Approval",
        status: "draft",
        priority: "low",
        category: "operations",
        ownerName: "Mgr",
        amountCents: 500,
      }),
    });
    expect(recRes.status).toBe(201);
    const rec = (await recRes.json()) as { id: string };

    const rbacRes = await app.request("/api/rbac", {
      headers: { cookie: adminCookie },
    });
    const rbac = (await rbacRes.json()) as {
      roles: { id: string; slug: string }[];
    };
    const adminRoleId =
      rbac.roles.find((r) => r.slug === "tenant_admin")?.id ??
      rbac.roles[0]?.id ??
      "role_admin";

    const aprRes = await app.request("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: managerCookie },
      body: JSON.stringify({
        workspaceId: "active",
        type: "record.release",
        priority: "high",
        title: "Activate record",
        targetResource: "records",
        targetId: rec.id,
        assigneeRoleId: adminRoleId,
        slaHours: 48,
        payloadAfter: { status: "active", title: "After Approval" },
      }),
    });
    expect(aprRes.status).toBe(201);
    const apr = (await aprRes.json()) as { id: string };

    const adminNotifs = await app.request("/api/notifications", {
      headers: { cookie: adminCookie },
    });
    expect(adminNotifs.status).toBe(200);
    const notifsBody = (await adminNotifs.json()) as {
      items: {
        entityType: string | null;
        entityId: string | null;
        actionUrl: string | null;
      }[];
    };
    const foundNotif = notifsBody.items.find(
      (n) => n.entityType === "approval" && n.entityId === apr.id,
    );
    expect(foundNotif).toBeDefined();
    expect(foundNotif?.actionUrl).toBe(`/dashboard/approvals?focus=${apr.id}`);

    const decideRes = await app.request(`/api/approvals/${apr.id}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: adminCookie },
      body: JSON.stringify({ decision: "approved" }),
    });
    expect(decideRes.status).toBe(200);

    const updatedRecRes = await app.request(`/api/records/${rec.id}`, {
      headers: { cookie: adminCookie },
    });
    expect(updatedRecRes.status).toBe(200);
    const updatedRec = (await updatedRecRes.json()) as {
      status: string;
      title: string;
    };
    expect(updatedRec.status).toBe("active");
    expect(updatedRec.title).toBe("After Approval");
  });
});

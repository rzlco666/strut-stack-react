import { describe, expect, test } from "bun:test";
import { createApp } from "../app";
import { MemoryStore } from "../shared/memory-store";

async function signInAdmin(app: ReturnType<typeof createApp>): Promise<string> {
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

describe("@strut/api records edge cases", () => {
  test("PATCH /api/records/:id updates record and returns 404 on missing id", async () => {
    const app = createApp({ store: new MemoryStore() });
    const cookie = await signInAdmin(app);

    const ok = await app.request("/api/records/rec_acm_001", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ title: "Updated Title", status: "active" }),
    });
    expect(ok.status).toBe(200);
    const updated = (await ok.json()) as { title: string; status: string };
    expect(updated.title).toBe("Updated Title");
    expect(updated.status).toBe("active");

    const missing = await app.request("/api/records/rec_missing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ title: "Nope" }),
    });
    expect(missing.status).toBe(404);
  });

  test("inclusive UTC date range and multi-sort allowlist", async () => {
    const store = new MemoryStore();
    const acmeRecs = store.records.filter((r) => r.workspaceId === "ws_acme");
    if (acmeRecs[0]) acmeRecs[0].createdAt = "2026-10-01T09:00:00.000Z";
    if (acmeRecs[1]) acmeRecs[1].createdAt = "2026-10-02T09:00:00.000Z";
    if (acmeRecs[2]) acmeRecs[2].createdAt = "2026-10-03T09:00:00.000Z";
    const app = createApp({ store });
    const cookie = await signInAdmin(app);

    const range = await app.request(
      "/api/records?dateFrom=2026-10-01&dateTo=2026-10-03&pageSize=10",
      { headers: { cookie } },
    );
    expect(range.status).toBe(200);
    const rangeBody = (await range.json()) as { total: number };
    expect(rangeBody.total).toBe(3);

    const sorted = await app.request(
      "/api/records?sort=evil.drop,status.asc,amountCents.desc&pageSize=10",
      { headers: { cookie } },
    );
    expect(sorted.status).toBe(200);
    const sortedBody = (await sorted.json()) as {
      items: { status: string; amountCents: number }[];
    };
    expect(sortedBody.items.length).toBe(10);
    expect(sortedBody.items[0]?.status).toBe("active");
  });
});

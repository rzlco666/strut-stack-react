import { type CrudSpec, slugToCamel } from "./types";

export function renderApiTest(spec: CrudSpec): string {
  const s = spec.slug;
  const sample: Record<string, unknown> = {};
  for (const f of spec.fields) {
    if (f.type === "string") sample[f.name] = `Sample ${f.name}`;
    else if (f.type === "number") sample[f.name] = 42;
    else if (f.type === "money") sample[f.name] = 12500;
    else if (f.type === "boolean") sample[f.name] = true;
    else if (f.type === "date") sample[f.name] = "2026-11-26";
    else if (f.type === "enum") sample[f.name] = f.enumValues?.[0] ?? "draft";
  }
  const firstField = spec.fields[0];
  const patchBody =
    firstField?.type === "string"
      ? `{ ${firstField.name}: "Updated value" }`
      : "{}";
  const camel = slugToCamel(s);

  return `import { describe, expect, test } from "bun:test";
import { signIn, withTestApp } from "@strut/api/testing";

describe("@strut/api generated ${camel}", () => {
  test("CRUD lifecycle and RBAC 403 enforcement", async () => {
    await withTestApp(async ({ app }) => {
      const unauth = await app.request("/api/${s}");
      expect(unauth.status).toBe(401);

      const { cookie: adminCookie } = await signIn(
        app,
        "platform.admin@strut.dev",
        "Admin123!",
      );
      const createdRes = await app.request("/api/${s}", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: adminCookie },
        body: JSON.stringify(${JSON.stringify(sample)}),
      });
      expect(createdRes.status).toBe(201);
      const created = (await createdRes.json()) as { id: string };

      const listRes = await app.request("/api/${s}", { headers: { cookie: adminCookie } });
      expect(listRes.status).toBe(200);
      const listBody = (await listRes.json()) as { total: number };
      expect(listBody.total).toBe(1);

      const patchRes = await app.request(\`/api/${s}/\${created.id}\`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: adminCookie },
        body: JSON.stringify(${patchBody}),
      });
      expect(patchRes.status).toBe(200);

      const missingRes = await app.request("/api/${s}/missing_id", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: adminCookie },
        body: JSON.stringify(${patchBody}),
      });
      expect(missingRes.status).toBe(404);

      const { cookie: memberCookie } = await signIn(app, "member@strut.dev", "Member123!");
      expect((await app.request("/api/${s}", { headers: { cookie: memberCookie } })).status).toBe(403);
      expect((await app.request(\`/api/${s}/\${created.id}\`, { method: "DELETE", headers: { cookie: memberCookie } })).status).toBe(403);

      const delRes = await app.request(\`/api/${s}/\${created.id}\`, {
        method: "DELETE",
        headers: { cookie: adminCookie },
      });
      expect(delRes.status).toBe(200);
    });
  });
});
`;
}

import { type StrutDb, withSystemDb } from "@strut/db";
import { records } from "@strut/db/schema";
import { eq } from "drizzle-orm";
import { clearAuthUserCacheForTests } from "../lib/auth-user-cache";
import type { AppType } from "./http";
import { apiJson } from "./http";
import { signInAdminWorkspace } from "./sign-in-helpers";

export type { ApiCallExpect, ApiJsonInit, AppType } from "./http";
export {
  apiExpectCalls,
  apiExpectEmptyPageKeepsTotal,
  apiJson,
  extractCookie,
} from "./http";
export {
  bindPgliteApp,
  createPgliteTestHooks,
  requirePgliteApp,
  requirePgliteDb,
  testApp,
  testDb,
} from "./pglite-suite-host";
export * from "./sign-in-helpers";
export * from "./suite-fixtures";
export * from "./test-app-factory";
export * from "./write-validation";

export async function resetAcmeOpsGroupRoles(app: AppType): Promise<void> {
  const cookie = await signInAdminWorkspace(app, "ws_acme");
  await apiJson(app, "/api/groups/grp_acme_ops/roles", {
    method: "PUT",
    cookie,
    body: { roleIds: ["role_acme_member"] },
  });
}

export async function seedAcmeRecordDates(db: StrutDb): Promise<void> {
  const specs = [
    { id: "rec_acm_001", at: "2026-10-01T09:00:00.000Z" },
    { id: "rec_acm_002", at: "2026-10-02T09:00:00.000Z" },
    { id: "rec_acm_003", at: "2026-10-03T09:00:00.000Z" },
  ];
  await withSystemDb(db, async (tx) => {
    for (const row of specs) {
      const at = new Date(row.at);
      await tx
        .update(records)
        .set({ createdAt: at, updatedAt: at })
        .where(eq(records.id, row.id));
    }
  });
}

export { clearAuthUserCacheForTests };

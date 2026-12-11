import { expect } from "bun:test";
import type { WorkspaceNavConfig } from "@strut/core";
import { type StrutDb, withSystemDb } from "@strut/db";
import { session as sessionTable, user as userTable } from "@strut/db/schema";
import { desc, eq } from "drizzle-orm";
import type { AppType } from "./http";
import { apiJson } from "./http";

const TEST_NAV_SECTION = { id: "sec_1", label: "Main" } as const;

/** Invalid workspace nav PUT bodies (XSS href, protocol-relative path, nested folders). */
export const TEST_INVALID_WORKSPACE_NAV_BODIES = [
  {
    version: 1 as const,
    sections: [
      {
        ...TEST_NAV_SECTION,
        items: [
          {
            kind: "external" as const,
            id: "ext_xss",
            label: "Bad",
            href: "javascript:alert(1)",
          },
        ],
      },
    ],
  },
  {
    version: 1 as const,
    sections: [
      {
        ...TEST_NAV_SECTION,
        items: [
          {
            kind: "link" as const,
            id: "lnk_bad",
            label: "Bad",
            to: "//evil.example.com",
          },
        ],
      },
    ],
  },
  {
    version: 1 as const,
    sections: [
      {
        ...TEST_NAV_SECTION,
        items: [
          {
            kind: "folder" as const,
            id: "fld_outer",
            label: "Outer",
            children: [
              {
                kind: "folder" as const,
                id: "fld_inner",
                label: "Inner",
                children: [],
              },
            ],
          },
        ],
      },
    ],
  },
] as const;

export const TEST_VALID_WORKSPACE_NAV: WorkspaceNavConfig = {
  version: 1,
  sections: [
    {
      id: "sec_main",
      label: "Main",
      items: [
        {
          kind: "builtin",
          id: "nav_dashboard",
          label: "Home",
          icon: "house",
        },
        {
          kind: "link",
          id: "link_docs",
          label: "Docs",
          to: "/dashboard/records",
          icon: "book",
        },
      ],
    },
  ],
};

/** Latest Better Auth session expiry for an email (PGlite integration suites). */
export async function readLatestSessionExpiresAt(
  db: StrutDb,
  email: string,
): Promise<Date | null> {
  return withSystemDb(db, async (tx) => {
    const [row] = await tx
      .select({ expiresAt: sessionTable.expiresAt })
      .from(sessionTable)
      .innerJoin(userTable, eq(sessionTable.userId, userTable.id))
      .where(eq(userTable.email, email))
      .orderBy(desc(sessionTable.createdAt))
      .limit(1);
    return row?.expiresAt ?? null;
  });
}

/** Minimal tenant record POST body for PGlite integration suites. */
export function testAcmeRecordBody(
  title: string,
  overrides?: {
    status?: "active" | "draft";
    priority?: "low" | "medium" | "high";
    category?: string;
    amountCents?: number;
    ownerName?: string;
  },
) {
  return {
    title,
    status: overrides?.status ?? "active",
    priority: overrides?.priority ?? "medium",
    category: overrides?.category ?? "operations",
    ownerName: overrides?.ownerName ?? "Ops",
    amountCents: overrides?.amountCents ?? 1000,
  };
}

/** Karya: tenant_admin only via grp_karya_clinic; direct admin role cleared. */
export const KARYA_LAST_ADMIN_GUARD_SCENARIOS = [
  {
    name: "cannot strip tenant_admin from group when it is the last admin grant",
    path: "/api/groups/grp_karya_clinic/roles",
    init: {
      method: "PUT" as const,
      body: { roleIds: ["role_karya_member"] },
    },
  },
  {
    name: "cannot delete group that holds the last group-granted tenant admin",
    path: "/api/groups/grp_karya_clinic",
    init: { method: "DELETE" as const },
  },
  {
    name: "cannot clear group members when the group holds the last tenant admin",
    path: "/api/groups/grp_karya_clinic/members",
    init: {
      method: "PUT" as const,
      body: { userIds: [] as string[] },
    },
  },
  {
    name: "cannot clear user groups when user holds the last group-granted tenant admin",
    path: "/api/users/usr_karya_member/groups",
    init: {
      method: "PUT" as const,
      body: { groupIds: [] as string[] },
    },
  },
  {
    name: "cannot remove last group-granted tenant admin from workspace",
    path: "/api/users/usr_karya_member",
    init: { method: "DELETE" as const },
  },
  {
    name: "cannot suspend the last tenant admin when admin is group-granted only",
    path: "/api/users/usr_karya_member/status",
    init: {
      method: "PATCH" as const,
      body: { status: "suspended" as const },
    },
  },
] as const;

export async function apiExpectKaryaLastAdminGuard(
  app: AppType,
  cookie: string,
  scenario: (typeof KARYA_LAST_ADMIN_GUARD_SCENARIOS)[number],
): Promise<void> {
  const { data } = await apiJson<{ error: { code: string } }>(
    app,
    scenario.path,
    {
      ...scenario.init,
      cookie,
      expectStatus: 400,
    },
  );
  expect(data.error.code).toBe("LAST_SUPER_ADMIN_PROTECTED");
}

export async function prepareKaryaGroupOnlyAdmin(
  app: AppType,
  cookie: string,
): Promise<void> {
  await apiJson(app, "/api/groups/grp_karya_clinic/roles", {
    method: "PUT",
    cookie,
    body: { roleIds: ["role_karya_tenant_admin", "role_karya_member"] },
    expectStatus: 200,
  });
  await apiJson(app, "/api/users/usr_karya_admin/roles", {
    method: "PUT",
    cookie,
    body: { roleIds: ["role_karya_member"] },
    expectStatus: 200,
  });
  await apiJson(app, "/api/users/usr_karya_admin/groups", {
    method: "PUT",
    cookie,
    body: { groupIds: [] },
    expectStatus: 200,
  });
}

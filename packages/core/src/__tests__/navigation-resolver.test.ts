import { describe, expect, it } from "bun:test";
import {
  isSafeExternalNavUrl,
  isSafeInternalNavPath,
  NavFolderItemSchema,
  type WorkspaceNavConfig,
} from "../schemas/navigation";
import {
  type BuiltinNavCatalogSection,
  buildDefaultWorkspaceNavConfig,
  resolveNavigation,
  syncWorkspaceNavWithCatalog,
} from "../schemas/navigation-resolver";

const CATALOG: BuiltinNavCatalogSection[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      {
        id: "overview",
        sectionId: "workspace",
        label: "Overview",
        icon: "house",
        to: "/dashboard",
      },
      {
        id: "records",
        sectionId: "workspace",
        label: "Records",
        icon: "database",
        to: "/dashboard/records",
        requiredPermission: "records:read",
      },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    items: [
      {
        id: "users",
        sectionId: "admin",
        label: "Users",
        icon: "persons",
        to: "/dashboard/users",
        requiredPermission: "users:read",
      },
    ],
  },
];

describe("navigation path & URL guards", () => {
  it("validates internal paths", () => {
    expect(isSafeInternalNavPath("/dashboard")).toBe(true);
    expect(isSafeInternalNavPath("/dashboard/records?tab=all")).toBe(true);
    expect(isSafeInternalNavPath("//evil.com")).toBe(false);
    expect(isSafeInternalNavPath("/login")).toBe(false);
    expect(isSafeInternalNavPath("/dashboard\nfoo")).toBe(false);
  });

  it("validates external https URLs", () => {
    expect(isSafeExternalNavUrl("https://docs.strut.dev/guide")).toBe(true);
    expect(isSafeExternalNavUrl("http://docs.strut.dev")).toBe(false);
    expect(isSafeExternalNavUrl("javascript:alert(1)")).toBe(false);
  });

  it("rejects nested folders in schema", () => {
    const res = NavFolderItemSchema.safeParse({
      kind: "folder",
      id: "f1",
      label: "Folder",
      children: [{ kind: "folder", id: "f2", label: "Nested", children: [] }],
    });
    expect(res.success).toBe(false);
  });
});

describe("resolveNavigation", () => {
  it("builds default config and auto-discovers missing built-ins", () => {
    const partial: WorkspaceNavConfig = {
      version: 1,
      sections: [
        {
          id: "workspace",
          label: "Workspace",
          items: [{ kind: "builtin", id: "overview" }],
        },
      ],
    };
    const resolved = resolveNavigation({
      catalog: CATALOG,
      workspaceConfig: partial,
      permissions: ["*:*"],
    });
    expect(resolved.sections.map((s) => s.id)).toEqual(["workspace", "admin"]);
    expect(resolved.sections[0]?.items.map((i) => i.id)).toEqual([
      "overview",
      "records",
    ]);
  });

  it("enforces base built-in and additive custom RBAC", () => {
    const config = buildDefaultWorkspaceNavConfig(CATALOG);
    config.sections[0]?.items.push({
      kind: "link",
      id: "custom-audit",
      label: "Audit",
      to: "/dashboard/audit",
      requiredPermission: "audit:read",
    });

    const resolved = resolveNavigation({
      catalog: CATALOG,
      workspaceConfig: config,
      permissions: ["records:read"],
    });
    expect(resolved.sections.map((s) => s.id)).toEqual(["workspace"]);
    expect(resolved.sections[0]?.items.map((i) => i.id)).toEqual([
      "overview",
      "records",
    ]);
  });

  it("applies personal overrides and prunes empty folders", () => {
    const config: WorkspaceNavConfig = {
      version: 1,
      sections: [
        {
          id: "workspace",
          label: "Workspace",
          items: [
            { kind: "builtin", id: "overview" },
            {
              kind: "folder",
              id: "restricted-folder",
              label: "Restricted",
              children: [{ kind: "builtin", id: "users" }],
            },
          ],
        },
        {
          id: "admin",
          label: "Administration",
          items: [{ kind: "builtin", id: "records" }],
        },
      ],
    };

    const resolved = resolveNavigation({
      catalog: CATALOG,
      workspaceConfig: config,
      personalOverride: {
        sectionOrder: ["admin", "workspace"],
        labelOverrides: { overview: "Home" },
        pinnedIds: ["overview"],
        collapsedSectionIds: ["admin"],
      },
      permissions: ["records:read"],
    });

    expect(resolved.sections.map((s) => s.id)).toEqual(["admin", "workspace"]);
    expect(resolved.sections[0]?.collapsed).toBe(true);
    expect(resolved.sections[1]?.items.map((i) => i.id)).toEqual(["overview"]);
    expect(resolved.sections[1]?.items[0]?.label).toBe("Home");
    expect(resolved.pinned.map((p) => p.id)).toEqual(["overview"]);
  });

  it("syncWorkspaceNavWithCatalog returns default on empty and merges new modules", () => {
    const empty = syncWorkspaceNavWithCatalog(
      { version: 1, sections: [] },
      CATALOG,
    );
    expect(empty.sections.map((s) => s.id)).toEqual(["workspace", "admin"]);

    const custom: WorkspaceNavConfig = {
      version: 1,
      sections: [
        {
          id: "workspace",
          label: "My Workspace",
          items: [
            {
              kind: "folder",
              id: "f1",
              label: "Core",
              children: [{ kind: "builtin", id: "overview" }],
            },
          ],
        },
      ],
    };
    const extendedCatalog: BuiltinNavCatalogSection[] = [
      ...CATALOG,
      {
        id: "billing",
        label: "Billing",
        items: [
          {
            id: "/dashboard/invoices",
            sectionId: "billing",
            label: "Invoices",
            icon: "file-text",
            to: "/dashboard/invoices",
          },
        ],
      },
    ];
    const synced = syncWorkspaceNavWithCatalog(custom, extendedCatalog);
    expect(synced.sections.map((s) => s.id)).toEqual([
      "workspace",
      "admin",
      "billing",
    ]);
    expect(synced.sections[0]?.items.map((i) => i.id)).toEqual([
      "f1",
      "records",
    ]);
  });
});

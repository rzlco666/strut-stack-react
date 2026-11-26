import {
  DEFAULT_PERMISSIONS,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  RECORD_STATUSES,
  WILDCARD_PERMISSION,
} from "@strut/core";

export const SEED_ROLES = [
  {
    id: "role_super_admin",
    slug: "super_admin",
    name: "Super Admin",
    description: "Full platform access",
    isSystem: true,
    permissions: [WILDCARD_PERMISSION],
  },
  {
    id: "role_manager",
    slug: "manager",
    name: "Manager",
    description: "Manage records, users, and groups",
    isSystem: true,
    permissions: [
      "records:read",
      "records:create",
      "records:update",
      "records:delete",
      "users:read",
      "groups:read",
      "audit:read",
      "settings:read",
      "notifications:read",
      "notifications:manage",
      "profile:manage",
    ],
  },
  {
    id: "role_member",
    slug: "member",
    name: "Member",
    description: "Standard workspace member",
    isSystem: true,
    permissions: [
      "records:read",
      "records:create",
      "records:update",
      "notifications:read",
      "notifications:manage",
      "profile:manage",
    ],
  },
] as const;

export const SEED_GROUPS = [
  {
    id: "grp_platform",
    name: "Platform Engineering",
    description: "Core infrastructure and API maintainers",
    roleIds: ["role_manager"],
  },
  {
    id: "grp_design",
    name: "Design Systems",
    description: "UI primitives and token architecture",
    roleIds: ["role_member"],
  },
  {
    id: "grp_ops",
    name: "Operations",
    description: "Daily operations and compliance",
    roleIds: ["role_member"],
  },
] as const;

export const SEED_USERS = [
  {
    id: "usr_admin",
    name: "Admin Strut",
    email: "admin@strut.dev",
    passwordPlain: "Admin123!",
    status: "active" as const,
    roleIds: ["role_super_admin"],
    groupIds: ["grp_platform"],
  },
  {
    id: "usr_member",
    name: "Member Strut",
    email: "member@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    roleIds: ["role_member"],
    groupIds: ["grp_design"],
  },
] as const;

export const SEED_SETTINGS = {
  id: "default",
  appName: "Strut Stack",
  tagline: "Structural precision. Zero bloat.",
  allowPublicSignUp: true,
  defaultSignupRoleId: "role_member",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

const OWNERS = [
  "Aria Vance",
  "Liam Chen",
  "Nadia Patel",
  "Marcus Thorne",
  "Elena Rostova",
];

export function buildSeedRecords() {
  const baseMs = Date.UTC(2026, 9, 1, 9, 0, 0);
  return Array.from({ length: 60 }, (_, idx) => {
    const num = idx + 1;
    const code = `STR-${String(num).padStart(4, "0")}`;
    const status = RECORD_STATUSES[idx % RECORD_STATUSES.length] ?? "draft";
    const priority =
      RECORD_PRIORITIES[idx % RECORD_PRIORITIES.length] ?? "medium";
    const category =
      RECORD_CATEGORIES[idx % RECORD_CATEGORIES.length] ?? "operations";
    const ownerName = OWNERS[idx % OWNERS.length] ?? "Aria Vance";
    const createdAt = new Date(baseMs + idx * 86_400_000).toISOString();
    return {
      id: `rec_${String(num).padStart(4, "0")}`,
      code,
      title: `${category[0]?.toUpperCase()}${category.slice(1)} initiative #${num}`,
      status,
      priority,
      category,
      amountCents: ((num * 13750) % 950_000) + 25_000,
      ownerName,
      notes: `Deterministic seed record ${code}`,
      createdAt,
      updatedAt: createdAt,
    };
  });
}

export const SEED_PERMISSIONS = DEFAULT_PERMISSIONS.map((p, i) => ({
  id: `perm_${i + 1}`,
  ...p,
}));

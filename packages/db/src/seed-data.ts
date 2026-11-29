import {
  DEFAULT_PERMISSIONS,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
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
      "workspaces:read",
      "approvals:read",
      "approvals:create",
      "approvals:decide",
      "webhooks:read",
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
      "workspaces:read",
      "approvals:read",
      "approvals:create",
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
    department: "Platform Engineering",
    jobTitle: "Principal Architect",
    roleIds: ["role_super_admin"],
    groupIds: ["grp_platform"],
  },
  {
    id: "usr_member",
    name: "Member Strut",
    email: "member@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Design Systems",
    jobTitle: "Product Engineer",
    roleIds: ["role_member"],
    groupIds: ["grp_design"],
  },
  {
    id: "usr_aria",
    name: "Aria Vance",
    email: "aria.vance@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Security & Risk",
    jobTitle: "Security Lead",
    roleIds: ["role_manager"],
    groupIds: ["grp_platform"],
  },
  {
    id: "usr_liam",
    name: "Liam Chen",
    email: "liam.chen@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Platform Engineering",
    jobTitle: "Staff Backend Engineer",
    roleIds: ["role_manager"],
    groupIds: ["grp_platform"],
  },
  {
    id: "usr_nadia",
    name: "Nadia Patel",
    email: "nadia.patel@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Operations",
    jobTitle: "Operations Director",
    roleIds: ["role_manager"],
    groupIds: ["grp_ops"],
  },
  {
    id: "usr_marcus",
    name: "Marcus Thorne",
    email: "marcus.thorne@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Finance",
    jobTitle: "Finance Controller",
    roleIds: ["role_member"],
    groupIds: ["grp_ops"],
  },
  {
    id: "usr_elena",
    name: "Elena Rostova",
    email: "elena.rostova@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Design Systems",
    jobTitle: "Principal Designer",
    roleIds: ["role_member"],
    groupIds: ["grp_design"],
  },
  {
    id: "usr_david",
    name: "David Kim",
    email: "david.kim@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Platform Engineering",
    jobTitle: "Infrastructure SRE",
    roleIds: ["role_member"],
    groupIds: ["grp_platform"],
  },
  {
    id: "usr_sofia",
    name: "Sofia Alvarez",
    email: "sofia.alvarez@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    department: "Operations",
    jobTitle: "Compliance Auditor",
    roleIds: ["role_member"],
    groupIds: ["grp_ops"],
  },
  {
    id: "usr_omar",
    name: "Omar Farooq",
    email: "omar.farooq@strut.dev",
    passwordPlain: "Member123!",
    status: "suspended" as const,
    department: "Engineering",
    jobTitle: "Contractor (Former)",
    roleIds: ["role_member"],
    groupIds: ["grp_design"],
  },
] as const;

export const SEED_SETTINGS = {
  id: "default",
  appName: "Strut Stack",
  tagline: "Ship admin apps on day one",
  supportEmail: "ops@strut.dev",
  glassIntensity: "liquid" as const,
  allowPublicSignUp: true,
  defaultSignupRoleId: "role_member",
  minPasswordLength: 8,
  sessionTtlHours: 168,
  maintenanceMode: false,
  updatedAt: "2026-11-01T00:00:00.000Z",
};

const OWNERS = [
  "Aria Vance",
  "Liam Chen",
  "Nadia Patel",
  "Marcus Thorne",
  "Elena Rostova",
];
const DEPARTMENTS = ["Engineering", "Operations", "Finance", "Security"];
const TAG_POOL = ["q4", "compliance", "infra", "enterprise", "priority"];

const WORKSPACE_IDS = ["ws_core", "ws_apac", "ws_sec"] as const;

const REALISTIC_TITLES = [
  "SOC 2 Type II evidence collection",
  "EU-West Postgres failover drill",
  "Enterprise SAML SSO rollout",
  "Q4 cloud spend consolidation",
  "Webhook HMAC key rotation",
  "Zero-downtime Drizzle migration",
  "APAC edge cache warming",
  "RBAC policy audit export",
  "Billing ledger reconciliation",
  "Customer API rate-limit tiering",
  "Incident runbook automation",
  "Audit log retention archival",
  "TLS 1.3 cipher suite enforcement",
  "Multi-region read replica tuning",
  "Automated backup restore test",
  "Service account token expiry",
  "GDPR data export pipeline",
  "Tenant quota threshold alerting",
  "Production secret rotation",
  "OAuth PKCE flow verification",
] as const;

const WEIGHTED_STATUSES: readonly ("active" | "draft" | "archived")[] = [
  "active",
  "active",
  "active",
  "active",
  "active",
  "active",
  "draft",
  "draft",
  "archived",
  "archived",
];

const ORGANIC_DAYS_AGO = [
  1, 1, 2, 3, 3, 4, 5, 5, 5, 6, 8, 9, 9, 11, 12, 13, 14, 14, 15, 17, 19, 20, 21,
  22, 24, 25, 27, 28, 29, 29, 34, 38, 41, 45, 49, 52, 56, 61, 65, 70, 74, 79,
  82, 85, 88, 92, 96, 102, 108, 112, 118, 124,
] as const;

export function buildSeedRecords() {
  const nowMs = Date.now();
  return Array.from({ length: 60 }, (_, idx) => {
    const num = idx + 1;
    const code = `STR-${String(num).padStart(4, "0")}`;
    const workspaceId = WORKSPACE_IDS[idx % WORKSPACE_IDS.length] ?? "ws_core";
    const status =
      WEIGHTED_STATUSES[idx % WEIGHTED_STATUSES.length] ?? "active";
    const priority =
      RECORD_PRIORITIES[idx % RECORD_PRIORITIES.length] ?? "medium";
    const category =
      RECORD_CATEGORIES[idx % RECORD_CATEGORIES.length] ?? "operations";
    const ownerName = OWNERS[idx % OWNERS.length] ?? "Aria Vance";
    const department = DEPARTMENTS[idx % DEPARTMENTS.length] ?? "Engineering";
    const titleBase =
      REALISTIC_TITLES[idx % REALISTIC_TITLES.length] ?? "Operational review";
    const tags = [
      TAG_POOL[idx % TAG_POOL.length] ?? "enterprise",
      TAG_POOL[(idx + 2) % TAG_POOL.length] ?? "q4",
    ];
    const daysAgo = ORGANIC_DAYS_AGO[idx % ORGANIC_DAYS_AGO.length] ?? 14;
    let createdAt: string;
    if (idx >= 48 && idx <= 50) {
      createdAt = new Date(Date.UTC(2026, 9, idx - 47, 9, 0, 0)).toISOString();
    } else {
      let ts = nowMs - daysAgo * 86_400_000;
      const isoDay = new Date(ts).toISOString().slice(0, 10);
      if (isoDay >= "2026-10-01" && isoDay <= "2026-10-03") {
        ts -= 4 * 86_400_000;
      }
      createdAt = new Date(ts).toISOString();
    }
    const dueDate = new Date(
      nowMs + ((idx % 21) + 2) * 86_400_000,
    ).toISOString();
    return {
      id: `rec_${String(num).padStart(4, "0")}`,
      workspaceId,
      code,
      title: `${titleBase}`,
      status,
      priority,
      category,
      amountCents: ((num * 13750) % 950_000) + 25_000,
      ownerName,
      department,
      tags,
      dueDate,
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

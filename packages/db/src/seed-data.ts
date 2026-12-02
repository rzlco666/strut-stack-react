import {
  DEFAULT_PERMISSIONS,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  WILDCARD_PERMISSION,
} from "@strut/core";

export interface SeedRole {
  id: string;
  workspaceId: string;
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: readonly string[];
}

export const TENANT_ROLE_TEMPLATES = [
  {
    slug: "tenant_admin",
    name: "Tenant Admin",
    description: "Full access within this workspace",
    isSystem: true,
    permissions: [WILDCARD_PERMISSION] as readonly string[],
  },
  {
    slug: "manager",
    name: "Manager",
    description: "Manage records, users, groups, and approvals",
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
    ] as readonly string[],
  },
  {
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
    ] as readonly string[],
  },
] as const;

export function buildTenantSystemRoles(workspaceId: string): SeedRole[] {
  const suffix = workspaceId.replace(/^ws_/, "");
  return TENANT_ROLE_TEMPLATES.map((tpl) => ({
    id: `role_${suffix}_${tpl.slug}`,
    workspaceId,
    slug: tpl.slug,
    name: tpl.name,
    description: tpl.description,
    isSystem: tpl.isSystem,
    permissions: tpl.permissions,
  }));
}

export const SEED_WORKSPACE_IDS = ["ws_acme", "ws_nova", "ws_karya"] as const;

export const SEED_ROLES: SeedRole[] = SEED_WORKSPACE_IDS.flatMap((wsId) =>
  buildTenantSystemRoles(wsId),
);

export const SEED_GROUPS = [
  {
    id: "grp_acme_fleet",
    workspaceId: "ws_acme",
    name: "Fleet & Customs",
    description: "Acme freight dispatch and customs clearance",
    roleIds: ["role_acme_manager"],
  },
  {
    id: "grp_acme_ops",
    workspaceId: "ws_acme",
    name: "Warehouse Ops",
    description: "Regional hub operations",
    roleIds: ["role_acme_member"],
  },
  {
    id: "grp_nova_risk",
    workspaceId: "ws_nova",
    name: "Risk & Treasury",
    description: "Nova settlement and fraud controls",
    roleIds: ["role_nova_manager"],
  },
  {
    id: "grp_karya_clinic",
    workspaceId: "ws_karya",
    name: "Clinical Compliance",
    description: "Karya Health patient data governance",
    roleIds: ["role_karya_member"],
  },
] as const;

export const SEED_USERS = [
  {
    id: "usr_platform_admin",
    name: "Raka Pratama",
    email: "platform.admin@strut.dev",
    passwordPlain: "Admin123!",
    status: "active" as const,
    isPlatformAdmin: true,
    department: "Platform",
    jobTitle: "Platform Super Admin",
  },
  {
    id: "usr_multi_tenant",
    name: "Nadia Kusuma",
    email: "multi.tenant@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Operations",
    jobTitle: "Cross-Org Lead",
  },
  {
    id: "usr_acme_admin",
    name: "Budi Santoso",
    email: "acme.admin@strut.dev",
    passwordPlain: "Admin123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Logistics",
    jobTitle: "Acme Tenant Admin",
  },
  {
    id: "usr_acme_ops",
    name: "Dimas Hartono",
    email: "dimas.hartono@acme.local",
    passwordPlain: "Member123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Warehouse",
    jobTitle: "Dispatch Coordinator",
  },
  {
    id: "usr_acme_suspended",
    name: "Omar Farooq",
    email: "omar.farooq@acme.local",
    passwordPlain: "Member123!",
    status: "suspended" as const,
    isPlatformAdmin: false,
    department: "Contractors",
    jobTitle: "Former Vendor",
  },
  {
    id: "usr_nova_manager",
    name: "Siti Rahma",
    email: "nova.manager@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Treasury",
    jobTitle: "Nova Risk Manager",
  },
  {
    id: "usr_nova_admin",
    name: "Kevin Tan",
    email: "kevin.tan@nova.local",
    passwordPlain: "Admin123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Security",
    jobTitle: "Nova Tenant Admin",
  },
  {
    id: "usr_karya_member",
    name: "Deni Wijaya",
    email: "karya.member@strut.dev",
    passwordPlain: "Member123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Clinical Ops",
    jobTitle: "Karya Member",
  },
  {
    id: "usr_karya_admin",
    name: "Dr. Ratna Sari",
    email: "ratna.sari@karya.local",
    passwordPlain: "Admin123!",
    status: "active" as const,
    isPlatformAdmin: false,
    department: "Medical Governance",
    jobTitle: "Karya Tenant Admin",
  },
] as const;

export const SEED_WORKSPACE_MEMBERS = [
  // Acme Logistics: Raka (Platform), Nadia (Tenant Admin), Budi (Tenant Admin), Dimas (Member), Omar (Suspended)
  {
    workspaceId: "ws_acme",
    userId: "usr_platform_admin",
    status: "active" as const,
    roleIds: ["role_acme_tenant_admin"],
    groupIds: ["grp_acme_fleet"],
  },
  {
    workspaceId: "ws_acme",
    userId: "usr_multi_tenant",
    status: "active" as const,
    roleIds: ["role_acme_tenant_admin"],
    groupIds: ["grp_acme_fleet"],
  },
  {
    workspaceId: "ws_acme",
    userId: "usr_acme_admin",
    status: "active" as const,
    roleIds: ["role_acme_tenant_admin"],
    groupIds: ["grp_acme_fleet"],
  },
  {
    workspaceId: "ws_acme",
    userId: "usr_acme_ops",
    status: "active" as const,
    roleIds: ["role_acme_member"],
    groupIds: ["grp_acme_ops"],
  },
  {
    workspaceId: "ws_acme",
    userId: "usr_acme_suspended",
    status: "suspended" as const,
    roleIds: ["role_acme_member"],
    groupIds: [] as string[],
  },
  // Nova Fintech: Nadia (Member - downgraded role!), Siti (Manager), Kevin (Tenant Admin)
  {
    workspaceId: "ws_nova",
    userId: "usr_multi_tenant",
    status: "active" as const,
    roleIds: ["role_nova_member"],
    groupIds: [] as string[],
  },
  {
    workspaceId: "ws_nova",
    userId: "usr_nova_manager",
    status: "active" as const,
    roleIds: ["role_nova_manager"],
    groupIds: ["grp_nova_risk"],
  },
  {
    workspaceId: "ws_nova",
    userId: "usr_nova_admin",
    status: "active" as const,
    roleIds: ["role_nova_tenant_admin"],
    groupIds: ["grp_nova_risk"],
  },
  // Karya Health: Deni (Member), Dr. Ratna (Tenant Admin) — Nadia has NO access here
  {
    workspaceId: "ws_karya",
    userId: "usr_karya_member",
    status: "active" as const,
    roleIds: ["role_karya_member"],
    groupIds: ["grp_karya_clinic"],
  },
  {
    workspaceId: "ws_karya",
    userId: "usr_karya_admin",
    status: "active" as const,
    roleIds: ["role_karya_tenant_admin"],
    groupIds: ["grp_karya_clinic"],
  },
] as const;

export const SEED_SETTINGS_BY_WORKSPACE = [
  {
    id: "ws_acme",
    appName: "Acme Logistics",
    tagline: "Global freight & customs command",
    supportEmail: "ops@acme.local",
    glassIntensity: "liquid" as const,
    allowPublicSignUp: true,
    defaultSignupRoleId: "role_acme_member",
    minPasswordLength: 8,
    sessionTtlHours: 168,
    maintenanceMode: false,
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "ws_nova",
    appName: "Nova Fintech",
    tagline: "Treasury & settlement controls",
    supportEmail: "risk@nova.local",
    glassIntensity: "liquid" as const,
    allowPublicSignUp: false,
    defaultSignupRoleId: "role_nova_member",
    minPasswordLength: 10,
    sessionTtlHours: 72,
    maintenanceMode: false,
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "ws_karya",
    appName: "Karya Health",
    tagline: "Clinical compliance & patient ops",
    supportEmail: "compliance@karya.local",
    glassIntensity: "subtle" as const,
    allowPublicSignUp: false,
    defaultSignupRoleId: "role_karya_member",
    minPasswordLength: 8,
    sessionTtlHours: 48,
    maintenanceMode: false,
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
] as const;

export const SEED_SETTINGS = SEED_SETTINGS_BY_WORKSPACE[0];

const TENANT_RECORD_CONFIG = [
  {
    workspaceId: "ws_acme",
    prefix: "ACM",
    count: 18,
    owners: ["Budi Santoso", "Nadia Kusuma", "Dimas Hartono"],
    departments: ["Freight", "Customs", "Warehouse"],
    titles: [
      "Jakarta-Singapore container manifest",
      "Port customs tariff reconciliation",
      "Cold-chain fleet GPS calibration",
      "Q4 carrier SLA settlement",
      "Bonded warehouse audit log",
      "Cross-border airway bill batch",
    ],
  },
  {
    workspaceId: "ws_nova",
    prefix: "NOV",
    count: 18,
    owners: ["Kevin Tan", "Siti Rahma", "Nadia Kusuma"],
    departments: ["Treasury", "Risk", "Compliance"],
    titles: [
      "SWIFT Nostro ledger reconciliation",
      "AML transaction threshold tuning",
      "PCI-DSS key ceremony evidence",
      "Instant payout liquidity buffer",
      "Chargeback dispute reserve batch",
      "KYB merchant onboarding review",
    ],
  },
  {
    workspaceId: "ws_karya",
    prefix: "KRY",
    count: 12,
    owners: ["Dr. Ratna Sari", "Deni Wijaya"],
    departments: ["Clinical", "Pharmacy", "Governance"],
    titles: [
      "EMR access audit trail export",
      "Vaccine cold-storage compliance",
      "BPJS claim batch verification",
      "Lab diagnostic vendor contract",
    ],
  },
] as const;

const WEIGHTED_STATUSES: readonly ("active" | "draft" | "archived")[] = [
  "active",
  "active",
  "active",
  "draft",
  "archived",
];

export function buildSeedRecords() {
  const nowMs = Date.now();
  const out: {
    id: string;
    workspaceId: string;
    code: string;
    title: string;
    status: "active" | "draft" | "archived";
    priority: (typeof RECORD_PRIORITIES)[number];
    category: (typeof RECORD_CATEGORIES)[number];
    amountCents: number;
    ownerName: string;
    department: string;
    tags: string[];
    dueDate: string;
    notes: string;
    createdAt: string;
    updatedAt: string;
  }[] = [];

  let globalIdx = 0;
  for (const cfg of TENANT_RECORD_CONFIG) {
    for (let i = 0; i < cfg.count; i++) {
      globalIdx++;
      const num = i + 1;
      const code = `${cfg.prefix}-${String(num).padStart(4, "0")}`;
      const ts = nowMs - (((globalIdx * 2) % 45) + 1) * 86_400_000;
      const createdAt = new Date(ts).toISOString();
      const dueDate = new Date(
        nowMs + ((i % 14) + 2) * 86_400_000,
      ).toISOString();
      out.push({
        id: `rec_${cfg.prefix.toLowerCase()}_${String(num).padStart(3, "0")}`,
        workspaceId: cfg.workspaceId,
        code,
        title: cfg.titles[i % cfg.titles.length] ?? "Operational record",
        status: WEIGHTED_STATUSES[i % WEIGHTED_STATUSES.length] ?? "active",
        priority: RECORD_PRIORITIES[i % RECORD_PRIORITIES.length] ?? "medium",
        category:
          RECORD_CATEGORIES[i % RECORD_CATEGORIES.length] ?? "operations",
        amountCents: ((num * 17500) % 850_000) + 35_000,
        ownerName: cfg.owners[i % cfg.owners.length] ?? "Owner",
        department: cfg.departments[i % cfg.departments.length] ?? "Operations",
        tags: [cfg.prefix.toLowerCase(), "q4"],
        dueDate,
        notes: `Tenant ${cfg.workspaceId} deterministic seed ${code}`,
        createdAt,
        updatedAt: createdAt,
      });
    }
  }
  return out;
}

export const SEED_PERMISSIONS = DEFAULT_PERMISSIONS.map((p, i) => ({
  id: `perm_${i + 1}`,
  ...p,
}));

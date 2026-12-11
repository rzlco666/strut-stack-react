import {
  buildTenantSystemRoles,
  DEFAULT_PERMISSIONS,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  type TenantSystemRoleSeed,
} from "@strut/core";

export { buildTenantSystemRoles, TENANT_ROLE_TEMPLATES } from "@strut/core";

const seedNow = Date.now();
const hoursAgo = (h: number) => new Date(seedNow - h * 3600_000).toISOString();
const hoursFromNow = (h: number) =>
  new Date(seedNow + h * 3600_000).toISOString();

export const SEED_WORKSPACES = [
  {
    id: "ws_acme",
    slug: "acme-logistics",
    name: "Acme Logistics",
    plan: "enterprise" as const,
    domain: "acme.strut.local",
    domainVerified: true,
    region: "ap-southeast-1",
    seatLimit: 50,
    recordLimit: 5000,
    webhookLimit: 25,
    status: "active" as const,
    createdAt: hoursAgo(720),
    updatedAt: hoursAgo(12),
  },
  {
    id: "ws_nova",
    slug: "nova-fintech",
    name: "Nova Fintech",
    plan: "growth" as const,
    domain: "nova.strut.local",
    domainVerified: true,
    region: "us-east-1",
    seatLimit: 25,
    recordLimit: 2000,
    webhookLimit: 10,
    status: "active" as const,
    createdAt: hoursAgo(480),
    updatedAt: hoursAgo(24),
  },
  {
    id: "ws_karya",
    slug: "karya-health",
    name: "Karya Health",
    plan: "starter" as const,
    domain: "karya.strut.local",
    domainVerified: false,
    region: "ap-southeast-1",
    seatLimit: 5,
    recordLimit: 20,
    webhookLimit: 3,
    status: "active" as const,
    createdAt: hoursAgo(240),
    updatedAt: hoursAgo(6),
  },
] as const;

export const SEED_WORKSPACE_IDS = SEED_WORKSPACES.map((ws) => ws.id);

export type SeedRole = TenantSystemRoleSeed;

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

export const SEED_LOGIN_ALIASES = {
  platformAdmin: "usr_platform_admin",
  multiTenant: "usr_multi_tenant",
  acmeAdmin: "usr_acme_admin",
  dimasMember: "usr_acme_ops",
  novaManager: "usr_nova_manager",
  karyaMember: "usr_karya_member",
  omarSuspended: "usr_acme_suspended",
} as const;

export type SeedLoginAlias = keyof typeof SEED_LOGIN_ALIASES;

export function seedLoginFor(alias: SeedLoginAlias): {
  email: string;
  password: string;
} {
  const userId = SEED_LOGIN_ALIASES[alias];
  const user = SEED_USERS.find((u) => u.id === userId);
  if (!user) {
    throw new Error(`Unknown seed login alias: ${alias}`);
  }
  return { email: user.email, password: user.passwordPlain };
}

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

export const SEED_APPROVALS = [
  {
    id: "apr_acme_01",
    workspaceId: "ws_acme",
    code: "APR-ACM-001",
    title: "[Acme] Release Jakarta-Singapore container manifest",
    type: "record.release",
    status: "pending" as const,
    priority: "high" as const,
    requesterId: "usr_acme_ops",
    requesterName: "Dimas Hartono",
    assigneeRoleId: "role_acme_tenant_admin",
    targetResource: "records",
    targetId: "rec_acm_001",
    payloadBefore: { status: "draft", amountCents: 420000 },
    payloadAfter: { status: "active", amountCents: 485000 },
    decisionNote: null,
    decidedBy: null,
    decidedAt: null,
    slaDueAt: hoursFromNow(14),
    createdAt: hoursAgo(4),
    updatedAt: hoursAgo(4),
  },
  {
    id: "apr_acme_02",
    workspaceId: "ws_acme",
    code: "APR-ACM-002",
    title: "[Acme] Archive Q3 port tariff batch",
    type: "record.archive",
    status: "approved" as const,
    priority: "low" as const,
    requesterId: "usr_acme_ops",
    requesterName: "Dimas Hartono",
    assigneeRoleId: "role_acme_tenant_admin",
    targetResource: "records",
    targetId: "rec_acm_002",
    payloadBefore: { status: "active" },
    payloadAfter: { status: "archived" },
    decisionNote: "Reconciled with customs ledger.",
    decidedBy: "acme.admin@strut.dev",
    decidedAt: hoursAgo(18),
    slaDueAt: hoursAgo(6),
    createdAt: hoursAgo(30),
    updatedAt: hoursAgo(18),
  },
  {
    id: "apr_nova_01",
    workspaceId: "ws_nova",
    code: "APR-NOV-001",
    title: "[Nova] Raise instant payout liquidity threshold",
    type: "record.release",
    status: "pending" as const,
    priority: "critical" as const,
    requesterId: "usr_multi_tenant",
    requesterName: "Nadia Kusuma",
    assigneeRoleId: "role_nova_manager",
    targetResource: "records",
    targetId: "rec_nov_001",
    payloadBefore: { amountCents: 250000 },
    payloadAfter: { amountCents: 750000 },
    decisionNote: null,
    decidedBy: null,
    decidedAt: null,
    slaDueAt: hoursFromNow(4),
    createdAt: hoursAgo(2),
    updatedAt: hoursAgo(2),
  },
  {
    id: "apr_karya_01",
    workspaceId: "ws_karya",
    code: "APR-KRY-001",
    title: "[Karya] Approve BPJS claim batch export",
    type: "users.export",
    status: "pending" as const,
    priority: "high" as const,
    requesterId: "usr_karya_member",
    requesterName: "Deni Wijaya",
    assigneeRoleId: "role_karya_tenant_admin",
    targetResource: "records",
    targetId: "rec_kry_001",
    payloadBefore: { format: "csv" },
    payloadAfter: { format: "csv", anonymized: true },
    decisionNote: null,
    decidedBy: null,
    decidedAt: null,
    slaDueAt: hoursFromNow(8),
    createdAt: hoursAgo(3),
    updatedAt: hoursAgo(3),
  },
] as const;

export const SEED_WEBHOOKS = [
  {
    id: "wh_acme_01",
    workspaceId: "ws_acme",
    name: "[Acme] Customs SIEM Stream",
    url: "https://siem.acme.local/v1/ingest",
    secret: "whsec_live_acme9f8a7b6c5d4e3f",
    events: ["records.updated", "approvals.decided"],
    status: "active" as const,
    description: "Acme Logistics customs & freight event sink",
    lastDeliveryAt: hoursAgo(1),
    createdAt: hoursAgo(300),
    updatedAt: hoursAgo(1),
  },
  {
    id: "wh_nova_01",
    workspaceId: "ws_nova",
    name: "[Nova] Treasury Slack Alerts",
    url: "https://hooks.slack.com/services/T00/B00/nova",
    secret: "whsec_live_nova4d3c2b1a0f9e8d",
    events: ["approvals.created", "approvals.decided"],
    status: "active" as const,
    description: "Real-time settlement alerts for Nova Risk team",
    lastDeliveryAt: hoursAgo(3),
    createdAt: hoursAgo(200),
    updatedAt: hoursAgo(3),
  },
  {
    id: "wh_karya_01",
    workspaceId: "ws_karya",
    name: "[Karya] Clinical Audit Bus",
    url: "https://audit.karya.local/hooks",
    secret: "whsec_live_karya1a2b3c4d5e6f7",
    events: ["records.created", "approvals.decided"],
    status: "paused" as const,
    description: "Paused during HIPAA certificate rotation",
    lastDeliveryAt: hoursAgo(48),
    createdAt: hoursAgo(150),
    updatedAt: hoursAgo(48),
  },
] as const;

export const SEED_WEBHOOK_DELIVERIES = [
  {
    id: "whd_acme_01",
    workspaceId: "ws_acme",
    endpointId: "wh_acme_01",
    eventType: "approvals.decided",
    statusCode: 200,
    latencyMs: 112,
    success: true,
    attemptCount: 1,
    requestHeaders: {
      "content-type": "application/json",
      "x-strut-signature": "t=1795680000,v1=8a4f2c91e0b7...",
    },
    payload: {
      id: "evt_acme_01",
      type: "approvals.decided",
      workspaceId: "ws_acme",
      data: { code: "APR-ACM-002", decision: "approved" },
    },
    responseBody: '{"ok":true,"ingested":1}',
    createdAt: hoursAgo(1),
  },
  {
    id: "whd_nova_01",
    workspaceId: "ws_nova",
    endpointId: "wh_nova_01",
    eventType: "approvals.created",
    statusCode: 500,
    latencyMs: 412,
    success: false,
    attemptCount: 2,
    requestHeaders: {
      "content-type": "application/json",
      "x-strut-signature": "t=1795672800,v1=7c12f9b4e3a1...",
    },
    payload: {
      id: "evt_nova_01",
      type: "approvals.created",
      workspaceId: "ws_nova",
      data: { code: "APR-NOV-001", priority: "critical" },
    },
    responseBody: "upstream timeout",
    createdAt: hoursAgo(3),
  },
] as const;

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
  const nowMs = seedNow;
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

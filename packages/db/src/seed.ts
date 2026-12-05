import { applyTenantRls } from "./apply-rls";
import { createDb, withSystemDb } from "./client";
import {
  account,
  approvalRequests,
  appSettings,
  auditLogs,
  groupRoles,
  groups,
  notifications,
  permissions,
  records,
  rolePermissions,
  roles,
  user,
  userGroups,
  userRoles,
  webhookDeliveries,
  webhookEndpoints,
  workspaceMembers,
  workspaces,
} from "./schema";
import {
  buildSeedRecords,
  SEED_GROUPS,
  SEED_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS_BY_WORKSPACE,
  SEED_USERS,
  SEED_WORKSPACE_MEMBERS,
} from "./seed-data";
import {
  SEED_APPROVALS,
  SEED_WEBHOOK_DELIVERIES,
  SEED_WEBHOOKS,
  SEED_WORKSPACES,
} from "./seed-enterprise";

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed demo credentials in production");
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required to run db:seed");
    process.exit(1);
  }
  const db = createDb(url);

  await withSystemDb(db, async (tx) => {
    await tx.insert(permissions).values(SEED_PERMISSIONS).onConflictDoNothing();

    for (const ws of SEED_WORKSPACES) {
      await tx
        .insert(workspaces)
        .values({
          ...ws,
          createdAt: new Date(ws.createdAt),
          updatedAt: new Date(ws.updatedAt),
        })
        .onConflictDoNothing();
    }

    for (const r of SEED_ROLES) {
      await tx
        .insert(roles)
        .values({
          id: r.id,
          workspaceId: r.workspaceId,
          slug: r.slug,
          name: r.name,
          description: r.description,
          isSystem: r.isSystem,
        })
        .onConflictDoNothing();
      for (const code of r.permissions) {
        await tx
          .insert(rolePermissions)
          .values({
            workspaceId: r.workspaceId,
            roleId: r.id,
            permissionCode: code,
          })
          .onConflictDoNothing();
      }
    }

    for (const g of SEED_GROUPS) {
      await tx
        .insert(groups)
        .values({
          id: g.id,
          workspaceId: g.workspaceId,
          name: g.name,
          description: g.description,
        })
        .onConflictDoNothing();
      for (const roleId of g.roleIds) {
        await tx
          .insert(groupRoles)
          .values({ workspaceId: g.workspaceId, groupId: g.id, roleId })
          .onConflictDoNothing();
      }
    }

    for (const u of SEED_USERS) {
      await tx
        .insert(user)
        .values({
          id: u.id,
          name: u.name,
          email: u.email,
          emailVerified: true,
          status: u.status,
          isPlatformAdmin: u.isPlatformAdmin,
          department: u.department,
          jobTitle: u.jobTitle,
        })
        .onConflictDoNothing();
      const passwordHash = await Bun.password.hash(u.passwordPlain, {
        algorithm: "bcrypt",
        cost: 10,
      });
      await tx
        .insert(account)
        .values({
          id: `acc_${u.id}`,
          accountId: u.id,
          providerId: "credential",
          userId: u.id,
          password: passwordHash,
        })
        .onConflictDoNothing();
    }

    for (const m of SEED_WORKSPACE_MEMBERS) {
      await tx
        .insert(workspaceMembers)
        .values({
          workspaceId: m.workspaceId,
          userId: m.userId,
          status: m.status,
        })
        .onConflictDoNothing();
      for (const roleId of m.roleIds) {
        await tx
          .insert(userRoles)
          .values({ workspaceId: m.workspaceId, userId: m.userId, roleId })
          .onConflictDoNothing();
      }
      for (const groupId of m.groupIds) {
        await tx
          .insert(userGroups)
          .values({ workspaceId: m.workspaceId, userId: m.userId, groupId })
          .onConflictDoNothing();
      }
    }

    for (const s of SEED_SETTINGS_BY_WORKSPACE) {
      await tx
        .insert(appSettings)
        .values({ ...s, updatedAt: new Date(s.updatedAt) })
        .onConflictDoNothing();
    }

    const seedRecs = buildSeedRecords().map((r) => ({
      ...r,
      dueDate: r.dueDate ? new Date(r.dueDate) : null,
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    }));
    await tx.insert(records).values(seedRecs).onConflictDoNothing();

    for (const a of SEED_APPROVALS) {
      await tx
        .insert(approvalRequests)
        .values({
          ...a,
          decidedAt: a.decidedAt ? new Date(a.decidedAt) : null,
          slaDueAt: a.slaDueAt ? new Date(a.slaDueAt) : null,
          createdAt: new Date(a.createdAt),
          updatedAt: new Date(a.updatedAt),
        })
        .onConflictDoNothing();
    }

    for (const w of SEED_WEBHOOKS) {
      await tx
        .insert(webhookEndpoints)
        .values({
          ...w,
          events: [...w.events],
          lastDeliveryAt: w.lastDeliveryAt ? new Date(w.lastDeliveryAt) : null,
          createdAt: new Date(w.createdAt),
          updatedAt: new Date(w.updatedAt),
        })
        .onConflictDoNothing();
    }

    for (const d of SEED_WEBHOOK_DELIVERIES) {
      await tx
        .insert(webhookDeliveries)
        .values({ ...d, createdAt: new Date(d.createdAt) })
        .onConflictDoNothing();
    }

    for (const ws of SEED_WORKSPACES) {
      await tx
        .insert(auditLogs)
        .values({
          id: `aud_seed_${ws.id}`,
          workspaceId: ws.id,
          actorId: "usr_platform_admin",
          actorEmail: "platform.admin@strut.dev",
          action: "seed.init",
          resource: "system",
          targetId: ws.id,
          metadata: { workspace: ws.name },
        })
        .onConflictDoNothing();
    }

    await tx
      .insert(notifications)
      .values([
        {
          id: "ntf_seed_acme",
          workspaceId: "ws_acme",
          userId: "usr_multi_tenant",
          titleKey: "notifications.welcome",
          bodyParams: { appName: "Acme Logistics" },
          type: "info",
          category: "system",
          entityType: "workspace",
          entityId: "ws_acme",
          actionUrl: "/dashboard/workspaces?focus=ws_acme",
        },
        {
          id: "ntf_seed_nova",
          workspaceId: "ws_nova",
          userId: "usr_multi_tenant",
          titleKey: "notifications.welcome",
          bodyParams: { appName: "Nova Fintech" },
          type: "info",
          category: "system",
          entityType: "workspace",
          entityId: "ws_nova",
          actionUrl: "/dashboard/workspaces?focus=ws_nova",
        },
      ])
      .onConflictDoNothing();
  });

  await applyTenantRls(db);
  console.log("Multi-tenant database seed + RLS completed.");
  process.exit(0);
}

main();

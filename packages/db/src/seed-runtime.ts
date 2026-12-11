import { eq } from "drizzle-orm";
import type { StrutDb } from "./client";
import { withSystemDb } from "./client";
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
  SEED_APPROVALS,
  SEED_GROUPS,
  SEED_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS_BY_WORKSPACE,
  SEED_USERS,
  SEED_WEBHOOK_DELIVERIES,
  SEED_WEBHOOKS,
  SEED_WORKSPACE_IDS,
  SEED_WORKSPACE_MEMBERS,
  SEED_WORKSPACES,
} from "./seed-data";

export async function seedStrutDatabase(db: StrutDb): Promise<void> {
  await withSystemDb(db, async (tx) => {
    await tx.insert(permissions).values(SEED_PERMISSIONS).onConflictDoNothing();

    await tx
      .insert(workspaces)
      .values(
        SEED_WORKSPACES.map((ws) => ({
          ...ws,
          createdAt: new Date(ws.createdAt),
          updatedAt: new Date(ws.updatedAt),
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(roles)
      .values(
        SEED_ROLES.map((r) => ({
          id: r.id,
          workspaceId: r.workspaceId,
          slug: r.slug,
          name: r.name,
          description: r.description,
          isSystem: r.isSystem,
        })),
      )
      .onConflictDoNothing();
    await tx
      .insert(rolePermissions)
      .values(
        SEED_ROLES.flatMap((r) =>
          r.permissions.map((permissionCode) => ({
            workspaceId: r.workspaceId,
            roleId: r.id,
            permissionCode,
          })),
        ),
      )
      .onConflictDoNothing();

    await tx
      .insert(groups)
      .values(
        SEED_GROUPS.map((g) => ({
          id: g.id,
          workspaceId: g.workspaceId,
          name: g.name,
          description: g.description,
        })),
      )
      .onConflictDoNothing();
    await tx
      .insert(groupRoles)
      .values(
        SEED_GROUPS.flatMap((g) =>
          g.roleIds.map((roleId) => ({
            workspaceId: g.workspaceId,
            groupId: g.id,
            roleId,
          })),
        ),
      )
      .onConflictDoNothing();

    for (const u of SEED_USERS) {
      const passwordHash = await Bun.password.hash(u.passwordPlain, {
        algorithm: "bcrypt",
        cost: 10,
      });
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

    await tx
      .insert(workspaceMembers)
      .values(
        SEED_WORKSPACE_MEMBERS.map((m) => ({
          workspaceId: m.workspaceId,
          userId: m.userId,
          status: m.status,
        })),
      )
      .onConflictDoNothing();
    await tx
      .insert(userRoles)
      .values(
        SEED_WORKSPACE_MEMBERS.flatMap((m) =>
          m.roleIds.map((roleId) => ({
            workspaceId: m.workspaceId,
            userId: m.userId,
            roleId,
          })),
        ),
      )
      .onConflictDoNothing();
    await tx
      .insert(userGroups)
      .values(
        SEED_WORKSPACE_MEMBERS.flatMap((m) =>
          m.groupIds.map((groupId) => ({
            workspaceId: m.workspaceId,
            userId: m.userId,
            groupId,
          })),
        ),
      )
      .onConflictDoNothing();

    await tx
      .insert(appSettings)
      .values(
        SEED_SETTINGS_BY_WORKSPACE.map((s) => ({
          ...s,
          updatedAt: new Date(s.updatedAt),
        })),
      )
      .onConflictDoNothing();

    const seedRecs = buildSeedRecords().map((r) => ({
      ...r,
      dueDate: r.dueDate ? new Date(r.dueDate) : null,
      createdAt: new Date(r.createdAt),
      updatedAt: new Date(r.updatedAt),
    }));
    await tx.insert(records).values(seedRecs).onConflictDoNothing();

    await tx
      .insert(approvalRequests)
      .values(
        SEED_APPROVALS.map((a) => ({
          ...a,
          decidedAt: a.decidedAt ? new Date(a.decidedAt) : null,
          slaDueAt: a.slaDueAt ? new Date(a.slaDueAt) : null,
          createdAt: new Date(a.createdAt),
          updatedAt: new Date(a.updatedAt),
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(webhookEndpoints)
      .values(
        SEED_WEBHOOKS.map((w) => ({
          ...w,
          events: [...w.events],
          lastDeliveryAt: w.lastDeliveryAt ? new Date(w.lastDeliveryAt) : null,
          createdAt: new Date(w.createdAt),
          updatedAt: new Date(w.updatedAt),
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(webhookDeliveries)
      .values(
        SEED_WEBHOOK_DELIVERIES.map((d) => ({
          ...d,
          createdAt: new Date(d.createdAt),
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(auditLogs)
      .values(
        SEED_WORKSPACES.map((ws) => ({
          id: `aud_seed_${ws.id}`,
          workspaceId: ws.id,
          actorId: "usr_platform_admin",
          actorEmail: "platform.admin@strut.dev",
          action: "seed.init",
          resource: "system",
          targetId: ws.id,
          metadata: { workspace: ws.name },
        })),
      )
      .onConflictDoNothing();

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

    const seededRecords = buildSeedRecords();
    const now = new Date();
    for (const wsId of SEED_WORKSPACE_IDS) {
      const recordCount = seededRecords.filter(
        (r) => r.workspaceId === wsId,
      ).length;
      const approvalCount = SEED_APPROVALS.filter(
        (a) => a.workspaceId === wsId,
      ).length;
      await tx
        .update(workspaces)
        .set({
          recordNextSeq: recordCount + 1,
          approvalNextSeq: approvalCount + 1,
          updatedAt: now,
        })
        .where(eq(workspaces.id, wsId));
    }
  });
}

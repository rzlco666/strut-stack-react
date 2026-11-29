import { createDb } from "./client";
import {
  account,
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
} from "./schema";
import {
  buildSeedRecords,
  SEED_GROUPS,
  SEED_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS,
  SEED_USERS,
} from "./seed-data";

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

  await db.insert(permissions).values(SEED_PERMISSIONS).onConflictDoNothing();
  for (const r of SEED_ROLES) {
    await db
      .insert(roles)
      .values({
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
      })
      .onConflictDoNothing();
    for (const code of r.permissions) {
      await db
        .insert(rolePermissions)
        .values({ roleId: r.id, permissionCode: code })
        .onConflictDoNothing();
    }
  }
  for (const g of SEED_GROUPS) {
    await db
      .insert(groups)
      .values({ id: g.id, name: g.name, description: g.description })
      .onConflictDoNothing();
    for (const roleId of g.roleIds) {
      await db
        .insert(groupRoles)
        .values({ groupId: g.id, roleId })
        .onConflictDoNothing();
    }
  }
  for (const u of SEED_USERS) {
    await db
      .insert(user)
      .values({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        status: u.status,
      })
      .onConflictDoNothing();
    const passwordHash = await Bun.password.hash(u.passwordPlain, {
      algorithm: "bcrypt",
      cost: 10,
    });
    await db
      .insert(account)
      .values({
        id: `acc_${u.id}`,
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: passwordHash,
      })
      .onConflictDoNothing();
    for (const roleId of u.roleIds) {
      await db
        .insert(userRoles)
        .values({ userId: u.id, roleId })
        .onConflictDoNothing();
    }
    for (const groupId of u.groupIds) {
      await db
        .insert(userGroups)
        .values({ userId: u.id, groupId })
        .onConflictDoNothing();
    }
  }
  await db
    .insert(appSettings)
    .values({
      ...SEED_SETTINGS,
      updatedAt: new Date(SEED_SETTINGS.updatedAt),
    })
    .onConflictDoNothing();

  const seedRecs = buildSeedRecords().map((r) => ({
    ...r,
    dueDate: r.dueDate ? new Date(r.dueDate) : null,
    createdAt: new Date(r.createdAt),
    updatedAt: new Date(r.updatedAt),
  }));
  await db.insert(records).values(seedRecs).onConflictDoNothing();

  await db
    .insert(auditLogs)
    .values({
      id: "aud_seed_1",
      actorId: "usr_admin",
      actorEmail: "admin@strut.dev",
      action: "seed.init",
      resource: "system",
      targetId: "default",
      metadata: { count: seedRecs.length },
    })
    .onConflictDoNothing();

  await db
    .insert(notifications)
    .values({
      id: "ntf_seed_1",
      userId: "usr_admin",
      titleKey: "notifications.welcome",
      bodyParams: { appName: SEED_SETTINGS.appName },
      type: "info",
    })
    .onConflictDoNothing();

  console.log("Database seed completed.");
  process.exit(0);
}

main();

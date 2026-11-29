import type { CreateRoleInput, RoleDto } from "@strut/core";
import type { StrutDb } from "@strut/db";
import { permissions, rolePermissions, roles } from "@strut/db/schema";
import { eq } from "drizzle-orm";
import type { RbacRepository } from "./rbac.memory";

export class DrizzleRbacRepository implements RbacRepository {
  constructor(private readonly db: StrutDb) {}

  private async hydrate(
    rows: (typeof roles.$inferSelect)[],
  ): Promise<RoleDto[]> {
    const rp = await this.db.select().from(rolePermissions);
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: rp
        .filter((x) => x.roleId === r.id)
        .map((x) => x.permissionCode),
    }));
  }

  async list() {
    const [rRows, pRows] = await Promise.all([
      this.db.select().from(roles),
      this.db.select().from(permissions),
    ]);
    return { roles: await this.hydrate(rRows), permissions: pRows };
  }

  async findRole(id: string) {
    const [row] = await this.db.select().from(roles).where(eq(roles.id, id));
    if (!row) return null;
    return (await this.hydrate([row]))[0] ?? null;
  }

  async createRole(input: CreateRoleInput) {
    const id = `role_${crypto.randomUUID().slice(0, 8)}`;
    const [row] = await this.db
      .insert(roles)
      .values({
        id,
        slug: input.slug,
        name: input.name,
        description: input.description ?? null,
        isSystem: false,
      })
      .returning();
    if (input.permissions.length > 0) {
      await this.db.insert(rolePermissions).values(
        input.permissions.map((permissionCode) => ({
          roleId: id,
          permissionCode,
        })),
      );
    }
    if (!row) throw new Error("Failed to create role");
    const hydrated = await this.hydrate([row]);
    const dto = hydrated[0];
    if (!dto) throw new Error("Failed to hydrate role");
    return dto;
  }

  async updateRole(
    id: string,
    input: { name?: string; description?: string | null },
  ) {
    const [row] = await this.db
      .update(roles)
      .set(input)
      .where(eq(roles.id, id))
      .returning();
    if (!row) return null;
    return (await this.hydrate([row]))[0] ?? null;
  }

  async updateRolePermissions(id: string, perms: string[]) {
    const uniquePerms = Array.from(new Set(perms));
    const row = await this.db.transaction(async (tx) => {
      const [found] = await tx.select().from(roles).where(eq(roles.id, id));
      if (!found) return null;
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
      if (uniquePerms.length > 0) {
        await tx.insert(rolePermissions).values(
          uniquePerms.map((permissionCode) => ({
            roleId: id,
            permissionCode,
          })),
        );
      }
      return found;
    });
    if (!row) return null;
    return (await this.hydrate([row]))[0] ?? null;
  }

  async deleteRole(id: string) {
    const del = await this.db
      .delete(roles)
      .where(eq(roles.id, id))
      .returning({ id: roles.id });
    return del.length > 0;
  }
}

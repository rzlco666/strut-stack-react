import {
  type CreateRoleInput,
  type SimulateRbacInput,
  type UpdateRoleInput,
  WILDCARD_PERMISSION,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import { assertCanGrantPermissions } from "../../../lib/privilege-guard";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { RbacRepository } from "../domain/rbac.port";

export class RbacService {
  constructor(
    private readonly repo: RbacRepository,
    private readonly audit: AuditLogger,
  ) {}

  list() {
    return this.repo.list();
  }

  async createRole(actor: AuthContextUser, input: CreateRoleInput) {
    assertCanGrantPermissions(actor, input.permissions);
    const created = await this.repo.createRole(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.create",
      resource: "rbac",
      targetId: created.id,
      metadata: { slug: created.slug },
    });
    return created;
  }

  async cloneRole(actor: AuthContextUser, id: string) {
    const source = await this.repo.findRole(id);
    if (!source) throw new AppError("NOT_FOUND", "Role not found", 404);
    const suffix = crypto.randomUUID().slice(0, 4);
    const created = await this.repo.createRole({
      slug: `${source.slug}_copy_${suffix}`,
      name: `${source.name} (Copy)`,
      description: source.description ?? undefined,
      permissions: source.permissions.includes(WILDCARD_PERMISSION)
        ? []
        : source.permissions,
    });
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.clone",
      resource: "rbac",
      targetId: created.id,
      metadata: { sourceId: source.id, slug: created.slug },
    });
    return created;
  }

  async updateRole(actor: AuthContextUser, id: string, input: UpdateRoleInput) {
    const existing = await this.repo.findRole(id);
    if (!existing) throw new AppError("NOT_FOUND", "Role not found", 404);
    assertCanGrantPermissions(actor, existing.permissions);
    const updated = await this.repo.updateRole(id, input);
    if (!updated) throw new AppError("NOT_FOUND", "Role not found", 404);
    return updated;
  }

  async updateRolePermissions(
    actor: AuthContextUser,
    id: string,
    perms: string[],
  ) {
    const role = await this.repo.findRole(id);
    if (!role) throw new AppError("NOT_FOUND", "Role not found", 404);
    if (role.slug === "super_admin" && !perms.includes(WILDCARD_PERMISSION)) {
      throw new AppError(
        "SYSTEM_ROLE_PROTECTED",
        "Cannot remove core permissions from super_admin",
        400,
      );
    }
    assertCanGrantPermissions(actor, role.permissions);
    assertCanGrantPermissions(actor, perms);
    const updated = await this.repo.updateRolePermissions(id, perms);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.permissions",
      resource: "rbac",
      targetId: id,
      metadata: { permissions: perms },
    });
    return updated;
  }

  async deleteRole(actor: AuthContextUser, id: string) {
    const role = await this.repo.findRole(id);
    if (!role) throw new AppError("NOT_FOUND", "Role not found", 404);
    if (role.isSystem) {
      throw new AppError(
        "SYSTEM_ROLE_PROTECTED",
        "System role cannot be deleted",
        400,
      );
    }
    assertCanGrantPermissions(actor, role.permissions);
    await this.repo.deleteRole(id);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.delete",
      resource: "rbac",
      targetId: id,
      metadata: { slug: role.slug },
    });
  }

  async simulate(input: SimulateRbacInput) {
    const [{ roles }, effectiveIds] = await Promise.all([
      this.repo.list(),
      this.repo.getUserEffectiveRoleIds(input.userId),
    ]);
    const roleSet = new Set(effectiveIds);
    const effectiveRoles = roles.filter((r) => roleSet.has(r.id));
    const matchedVia: string[] = [];
    let isWildcard = false;
    for (const role of effectiveRoles) {
      if (role.permissions.includes(WILDCARD_PERMISSION)) {
        isWildcard = true;
        matchedVia.push(`${role.name} (*:*)`);
      } else if (role.permissions.includes(input.permission)) {
        matchedVia.push(role.name);
      }
    }
    return {
      allowed: matchedVia.length > 0,
      permission: input.permission,
      userId: input.userId,
      matchedVia,
      isWildcard,
    };
  }
}

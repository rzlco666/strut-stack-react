import {
  type CreateRoleInput,
  err,
  ok,
  type Result,
  type SimulateRbacInput,
  type UpdateRoleInput,
  WILDCARD_PERMISSION,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import { checkCanGrantPermissions } from "../../../lib/privilege-guard";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import type { RbacRepository } from "../domain/rbac.port";

export class RbacService {
  constructor(
    private readonly repo: RbacRepository,
    private readonly audit: AuditLogger,
  ) {}

  list(workspaceId: string) {
    return this.repo.list(workspaceId);
  }

  async createRole(actor: AuthContextUser, input: CreateRoleInput) {
    const permCheck = checkCanGrantPermissions(actor, input.permissions);
    if (!permCheck.ok) return permCheck;
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.createRole(wsId, input);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.create",
      resource: "rbac",
      targetId: res.data.id,
      metadata: { slug: res.data.slug },
    });
    return res;
  }

  async cloneRole(actor: AuthContextUser, id: string) {
    const wsId = actor.activeWorkspaceId;
    const sourceRes = await this.repo.findRole(wsId, id);
    if (!sourceRes.ok) return sourceRes;
    if (!sourceRes.data) {
      return err({ type: "NOT_FOUND", message: "Role not found" } as const);
    }
    const source = sourceRes.data;
    const clonedPerms = source.permissions.includes(WILDCARD_PERMISSION)
      ? []
      : source.permissions;
    const permCheck = checkCanGrantPermissions(actor, clonedPerms);
    if (!permCheck.ok) return permCheck;
    const suffix = crypto.randomUUID().slice(0, 4);
    const createdRes = await this.repo.createRole(wsId, {
      slug: `${source.slug}_copy_${suffix}`,
      name: `${source.name} (Copy)`,
      description: source.description ?? undefined,
      permissions: clonedPerms,
    });
    if (!createdRes.ok) return createdRes;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.clone",
      resource: "rbac",
      targetId: createdRes.data.id,
      metadata: { sourceId: source.id, slug: createdRes.data.slug },
    });
    return createdRes;
  }

  async updateRole(actor: AuthContextUser, id: string, input: UpdateRoleInput) {
    const wsId = actor.activeWorkspaceId;
    const existingRes = await this.repo.findRole(wsId, id);
    if (!existingRes.ok) return existingRes;
    if (!existingRes.data) {
      return err({ type: "NOT_FOUND", message: "Role not found" } as const);
    }
    const permCheck = checkCanGrantPermissions(
      actor,
      existingRes.data.permissions,
    );
    if (!permCheck.ok) return permCheck;
    const updatedRes = await this.repo.updateRole(wsId, id, input);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "Role not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.update",
      resource: "rbac",
      targetId: id,
      metadata: {
        name: updatedRes.data.name,
        before: {
          name: existingRes.data.name,
          description: existingRes.data.description,
        },
        after: {
          name: updatedRes.data.name,
          description: updatedRes.data.description,
        },
      },
    });
    return ok(updatedRes.data);
  }

  async updateRolePermissions(
    actor: AuthContextUser,
    id: string,
    perms: string[],
  ) {
    const wsId = actor.activeWorkspaceId;
    const roleRes = await this.repo.findRole(wsId, id);
    if (!roleRes.ok) return roleRes;
    if (!roleRes.data) {
      return err({ type: "NOT_FOUND", message: "Role not found" } as const);
    }
    const role = roleRes.data;
    if (
      (role.slug === "tenant_admin" || role.slug === "super_admin") &&
      !perms.includes(WILDCARD_PERMISSION)
    ) {
      return err({
        type: "SYSTEM_ROLE_PROTECTED",
        message: "Cannot remove core permissions from tenant_admin",
      } as const);
    }
    const existingCheck = checkCanGrantPermissions(actor, role.permissions);
    if (!existingCheck.ok) return existingCheck;
    const newCheck = checkCanGrantPermissions(actor, perms);
    if (!newCheck.ok) return newCheck;
    const updatedRes = await this.repo.updateRolePermissions(wsId, id, perms);
    if (!updatedRes.ok) return updatedRes;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.permissions",
      resource: "rbac",
      targetId: id,
      metadata: { permissions: perms },
    });
    return ok(updatedRes.data);
  }

  async deleteRole(
    actor: AuthContextUser,
    id: string,
  ): Promise<Result<void, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const roleRes = await this.repo.findRole(wsId, id);
    if (!roleRes.ok) return roleRes;
    if (!roleRes.data) {
      return err({ type: "NOT_FOUND", message: "Role not found" } as const);
    }
    const role = roleRes.data;
    if (role.isSystem) {
      return err({
        type: "SYSTEM_ROLE_PROTECTED",
        message: "System role cannot be deleted",
      } as const);
    }
    const permCheck = checkCanGrantPermissions(actor, role.permissions);
    if (!permCheck.ok) return permCheck;
    const delRes = await this.repo.deleteRole(wsId, id);
    if (!delRes.ok) return delRes;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "rbac.role.delete",
      resource: "rbac",
      targetId: id,
      metadata: { slug: role.slug },
    });
    return ok(undefined);
  }

  async simulate(workspaceId: string, input: SimulateRbacInput) {
    const [listRes, effectiveRes] = await Promise.all([
      this.repo.list(workspaceId),
      this.repo.getUserEffectiveRoleIds(workspaceId, input.userId),
    ]);
    if (!listRes.ok) return listRes;
    if (!effectiveRes.ok) return effectiveRes;
    const roleSet = new Set(effectiveRes.data);
    const effectiveRoles = listRes.data.roles.filter((r) => roleSet.has(r.id));
    const matchedVia: string[] = [];
    let isWildcard = false;
    const [reqRes] = input.permission.split(":");
    const resourceWildcard = reqRes ? `${reqRes}:*` : "";
    for (const role of effectiveRoles) {
      if (role.permissions.includes(WILDCARD_PERMISSION)) {
        isWildcard = true;
        matchedVia.push(`${role.name} (*:*)`);
      } else if (
        resourceWildcard &&
        role.permissions.includes(resourceWildcard)
      ) {
        isWildcard = true;
        matchedVia.push(`${role.name} (${resourceWildcard})`);
      } else if (role.permissions.includes(input.permission)) {
        matchedVia.push(role.name);
      }
    }
    return ok({
      allowed: matchedVia.length > 0,
      permission: input.permission,
      userId: input.userId,
      matchedVia,
      isWildcard,
    });
  }
}

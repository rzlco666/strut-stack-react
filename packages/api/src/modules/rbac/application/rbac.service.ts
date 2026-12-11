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
import {
  checkCanGrantPermissions,
  isTenantAdminSlug,
} from "../../../lib/privilege-guard";
import type { AuditLogger, AuthContextUser } from "../../../shared/ports";
import { logActorAudit } from "../../../shared/ports";
import type { SettingsRepository } from "../../settings/domain/settings.port";
import type { WorkspacesRepository } from "../../workspaces/domain/workspaces.port";
import type { RbacRepository } from "../domain/rbac.port";

export class RbacService {
  constructor(
    private readonly repo: RbacRepository,
    private readonly audit: AuditLogger,
    private readonly workspacesRepo: WorkspacesRepository,
    private readonly settingsRepo: SettingsRepository,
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
    await logActorAudit(this.audit, actor, {
      action: "rbac.role.create",
      resource: "rbac",
      targetId: res.data.id,
      metadata: { slug: res.data.slug },
    });
    const bumpRes = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpRes.ok) return bumpRes;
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
    await logActorAudit(this.audit, actor, {
      action: "rbac.role.clone",
      resource: "rbac",
      targetId: createdRes.data.id,
      metadata: { sourceId: source.id, slug: createdRes.data.slug },
    });
    const bumpClone = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpClone.ok) return bumpClone;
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
    await logActorAudit(this.audit, actor, {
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
    const bumpUpdate = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpUpdate.ok) return bumpUpdate;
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
    if (isTenantAdminSlug(role.slug) && !perms.includes(WILDCARD_PERMISSION)) {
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
    await logActorAudit(this.audit, actor, {
      action: "rbac.role.permissions",
      resource: "rbac",
      targetId: id,
      metadata: { permissions: perms },
    });
    const bumpPerms = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpPerms.ok) return bumpPerms;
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
    const settingsRes = await this.settingsRepo.get(wsId);
    if (!settingsRes.ok) return settingsRes;
    if (settingsRes.data.defaultSignupRoleId === id) {
      return err({
        type: "VALIDATION_ERROR",
        message:
          "Change the default sign-up role in settings before deleting this role",
      });
    }
    const delRes = await this.repo.deleteRole(wsId, id);
    if (!delRes.ok) return delRes;
    await logActorAudit(this.audit, actor, {
      action: "rbac.role.delete",
      resource: "rbac",
      targetId: id,
      metadata: { slug: role.slug },
    });
    const bumpDel = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpDel.ok) return bumpDel;
    return ok(undefined);
  }

  async simulate(workspaceId: string, input: SimulateRbacInput) {
    const listRes = await this.repo.list(workspaceId);
    const effectiveRes = await this.repo.getUserEffectiveRoleIds(
      workspaceId,
      input.userId,
    );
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

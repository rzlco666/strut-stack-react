import {
  type CreateGroupInput,
  err,
  ok,
  type Result,
  type UpdateGroupInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import {
  assertTenantAdminSurvives,
  checkCanAssignRoles,
  isTenantAdminRoleId,
} from "../../../lib/privilege-guard";
import {
  type AuditLogger,
  type AuthContextUser,
  logActorAudit,
  type NotificationDispatcher,
} from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { UsersRepository } from "../../users/domain/users.port";
import type { WorkspacesRepository } from "../../workspaces/domain/workspaces.port";
import type { GroupsRepository } from "../domain/groups.port";

export class GroupsService {
  constructor(
    private readonly repo: GroupsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly rbacRepo: RbacRepository,
    private readonly usersRepo: UsersRepository,
    private readonly workspacesRepo: WorkspacesRepository,
  ) {}

  list(workspaceId: string) {
    return this.repo.list(workspaceId);
  }

  async create(actor: AuthContextUser, input: CreateGroupInput) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.create(wsId, input);
    if (!res.ok) return res;
    await logActorAudit(this.audit, actor, {
      action: "groups.create",
      resource: "groups",
      targetId: res.data.id,
      metadata: { name: res.data.name },
    });
    return res;
  }

  async update(workspaceId: string, id: string, input: UpdateGroupInput) {
    const res = await this.repo.update(workspaceId, id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    return ok(res.data);
  }

  private async requireGroupPrivilegeCeiling(
    actor: AuthContextUser,
    id: string,
  ) {
    const wsId = actor.activeWorkspaceId;
    const groupRes = await this.repo.findById(wsId, id);
    if (!groupRes.ok) return groupRes;
    if (!groupRes.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    const group = groupRes.data;
    const rolesRes = await this.rbacRepo.list(wsId);
    if (!rolesRes.ok) return rolesRes;
    const check = checkCanAssignRoles(
      actor,
      group.roleIds,
      rolesRes.data.roles,
    );
    if (!check.ok) return check;
    return ok({ group, roles: rolesRes.data.roles });
  }

  async remove(
    actor: AuthContextUser,
    id: string,
  ): Promise<Result<void, DomainError>> {
    const ceiling = await this.requireGroupPrivilegeCeiling(actor, id);
    if (!ceiling.ok) return ceiling;
    const wsId = actor.activeWorkspaceId;
    const { group, roles } = ceiling.data;
    const hasGroupAdmin = group.roleIds.some((rid) =>
      isTenantAdminRoleId(rid, roles),
    );
    if (hasGroupAdmin) {
      const guard = await assertTenantAdminSurvives(
        this.usersRepo,
        wsId,
        { groupRoleOverride: { groupId: id, roleIds: [] } },
        "Cannot delete the group that holds the last active tenant admin",
      );
      if (!guard.ok) return guard;
    }
    const res = await this.repo.remove(wsId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    await logActorAudit(this.audit, actor, {
      action: "groups.remove",
      resource: "groups",
      targetId: id,
      metadata: { name: ceiling.data.group.name },
    });
    const bumpRes = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpRes.ok) return bumpRes;
    return ok(undefined);
  }

  async setMembers(actor: AuthContextUser, id: string, userIds: string[]) {
    const ceiling = await this.requireGroupPrivilegeCeiling(actor, id);
    if (!ceiling.ok) return ceiling;
    const wsId = actor.activeWorkspaceId;
    const { group, roles } = ceiling.data;
    if (group.roleIds.some((rid) => isTenantAdminRoleId(rid, roles))) {
      const guard = await assertTenantAdminSurvives(
        this.usersRepo,
        wsId,
        { groupMemberOverride: { groupId: id, memberIds: userIds } },
        "Cannot remove the last active tenant admin from the group",
      );
      if (!guard.ok) return guard;
    }
    const res = await this.repo.setMembers(wsId, id, userIds);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    await logActorAudit(this.audit, actor, {
      action: "groups.setMembers",
      resource: "groups",
      targetId: res.data.id,
      metadata: { memberIds: res.data.memberIds },
    });
    const bumpMembers = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpMembers.ok) return bumpMembers;
    return ok(res.data);
  }

  async setRoles(actor: AuthContextUser, id: string, roleIds: string[]) {
    const ceiling = await this.requireGroupPrivilegeCeiling(actor, id);
    if (!ceiling.ok) return ceiling;
    const wsId = actor.activeWorkspaceId;
    const roleCheck = checkCanAssignRoles(actor, roleIds, ceiling.data.roles);
    if (!roleCheck.ok) return roleCheck;
    const { group, roles } = ceiling.data;
    const hadGroupAdmin = group.roleIds.some((rid) =>
      isTenantAdminRoleId(rid, roles),
    );
    const keepsGroupAdmin = roleIds.some((rid) =>
      isTenantAdminRoleId(rid, roles),
    );
    if (hadGroupAdmin && !keepsGroupAdmin) {
      const guard = await assertTenantAdminSurvives(
        this.usersRepo,
        wsId,
        { groupRoleOverride: { groupId: id, roleIds } },
        "Cannot remove tenant_admin from the last active admin",
      );
      if (!guard.ok) return guard;
    }
    const res = await this.repo.setRoles(wsId, id, roleIds);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    const updated = res.data;
    await logActorAudit(this.audit, actor, {
      action: "groups.setRoles",
      resource: "groups",
      targetId: updated.id,
      metadata: { roleIds: updated.roleIds },
    });
    for (const uid of updated.memberIds) {
      await this.notifications.dispatch({
        workspaceId: wsId,
        userId: uid,
        titleKey: "notifications.groupRolesUpdated",
        bodyParams: { groupName: updated.name },
        type: "security",
        category: "security",
        actorId: actor.id,
        actorName: actor.name,
        entityType: "group",
        entityId: updated.id,
        actionUrl: `/dashboard/groups?focus=${updated.id}`,
      });
    }
    const bumpRes = await this.workspacesRepo.bumpAuthzVersion(wsId);
    if (!bumpRes.ok) return bumpRes;
    return ok(updated);
  }
}

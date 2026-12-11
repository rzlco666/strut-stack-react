import {
  type CreateUserInput,
  err,
  ok,
  type Result,
  resolveEffectivePermissions,
  type UpdateUserInput,
  type UserStatus,
  type UsersQuery,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import type { DomainError } from "../../../lib/domain-error";
import {
  assertActorCanAssignGroups,
  assertTenantAdminSurvives,
  checkCanAssignRoles,
  checkCanManageUserPermissions,
  isEffectiveTenantAdmin,
} from "../../../lib/privilege-guard";
import { assertWorkspacePasswordPolicy } from "../../../lib/workspace-security-policy";
import {
  type AuditLogger,
  type AuthContextUser,
  logActorAudit,
  type NotificationDispatcher,
} from "../../../shared/ports";
import type { GroupsRepository } from "../../groups/domain/groups.port";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { WorkspacesRepository } from "../../workspaces/domain/workspaces.port";
import type { UsersRepository } from "../domain/users.port";

const userNotFound = (): Result<never, DomainError> =>
  err({ type: "NOT_FOUND", message: "User not found" } as const);

export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly rbacRepo: RbacRepository,
    private readonly groupsRepo: GroupsRepository,
    private readonly workspacesRepo: WorkspacesRepository,
    private readonly db: StrutDb,
  ) {}

  private bumpAuthz(workspaceId: string) {
    return this.workspacesRepo.bumpAuthzVersion(workspaceId);
  }

  private async loadWorkspaceRbac(workspaceId: string) {
    const rbacRes = await this.rbacRepo.list(workspaceId);
    if (!rbacRes.ok) return rbacRes;
    const groupsRes = await this.groupsRepo.list(workspaceId);
    if (!groupsRes.ok) return groupsRes;
    return ok({
      allRoles: rbacRes.data.roles,
      allGroups: groupsRes.data,
    });
  }

  private async checkCanManageTarget(actor: AuthContextUser, targetId: string) {
    const wsId = actor.activeWorkspaceId;
    const targetRes = await this.repo.findById(wsId, targetId);
    if (!targetRes.ok) return targetRes;
    if (!targetRes.data) return userNotFound();
    const target = targetRes.data;
    if (target.isPlatformAdmin) {
      return err({
        type: "FORBIDDEN",
        message: "You cannot manage platform administrator accounts",
      } as const);
    }
    const rbacCtx = await this.loadWorkspaceRbac(wsId);
    if (!rbacCtx.ok) return rbacCtx;
    const { allRoles, allGroups } = rbacCtx.data;
    const roleMap = new Map(allRoles.map((r) => [r.id, r]));
    const directPerms = target.roles.flatMap(
      (r) => roleMap.get(r.id)?.permissions ?? [],
    );
    const groupRoleIds = new Set(
      target.groups.flatMap(
        (g) => allGroups.find((x) => x.id === g.id)?.roleIds ?? [],
      ),
    );
    const groupPerms = Array.from(groupRoleIds).flatMap(
      (rid) => roleMap.get(rid)?.permissions ?? [],
    );
    const permCheck = checkCanManageUserPermissions(
      actor,
      resolveEffectivePermissions(directPerms, groupPerms),
    );
    if (!permCheck.ok) return permCheck;
    return ok({ target, allRoles, allGroups });
  }

  private async assertGlobalCredentialScoped(
    actorWsId: string,
    targetId: string,
  ) {
    const membershipsRes = await this.repo.countMembershipsForUser(targetId);
    if (!membershipsRes.ok) return membershipsRes;
    if (membershipsRes.data > 1) {
      return err({
        type: "FORBIDDEN",
        message:
          "You cannot change credentials for a user who belongs to multiple workspaces",
      } as const);
    }
    const inWsRes = await this.repo.findById(actorWsId, targetId);
    if (!inWsRes.ok) return inWsRes;
    if (!inWsRes.data) return userNotFound();
    return ok(undefined);
  }

  list(workspaceId: string, query: UsersQuery) {
    return this.repo.list(workspaceId, query);
  }

  async create(actor: AuthContextUser, input: CreateUserInput) {
    const wsId = actor.activeWorkspaceId;
    const rbacCtx = await this.loadWorkspaceRbac(wsId);
    if (!rbacCtx.ok) return rbacCtx;
    const { allRoles, allGroups } = rbacCtx.data;
    const roleCheck = checkCanAssignRoles(actor, input.roleIds, allRoles);
    if (!roleCheck.ok) return roleCheck;
    const groupCheck = assertActorCanAssignGroups(
      actor,
      input.groupIds,
      allRoles,
      allGroups,
    );
    if (!groupCheck.ok) return groupCheck;

    const existingGlobal = await this.repo.findByEmailGlobal(input.email);
    if (!existingGlobal.ok) return existingGlobal;
    if (existingGlobal.data) {
      const existingMember = await this.repo.findById(
        wsId,
        existingGlobal.data.id,
      );
      if (!existingMember.ok) return existingMember;
      if (existingMember.data) {
        return err({
          type: "CONFLICT",
          message: "User is already a member of this workspace",
        } as const);
      }
      return err({
        type: "CONFLICT",
        message:
          "A user with this email already exists; send a workspace invite instead",
      } as const);
    }

    const policyRes = await assertWorkspacePasswordPolicy(
      this.db,
      wsId,
      input.password,
    );
    if (!policyRes.ok) return policyRes;

    const createdRes = await this.repo.create(wsId, input);
    if (!createdRes.ok) return createdRes;
    await logActorAudit(this.audit, actor, {
      action: "users.create",
      resource: "users",
      targetId: createdRes.data.id,
      metadata: { email: createdRes.data.email },
    });
    const bumpRes = await this.bumpAuthz(wsId);
    if (!bumpRes.ok) return bumpRes;
    return createdRes;
  }

  async update(actor: AuthContextUser, id: string, input: UpdateUserInput) {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    if (input.email !== undefined) {
      const scopeRes = await this.assertGlobalCredentialScoped(wsId, id);
      if (!scopeRes.ok) return scopeRes;
    }
    const updatedRes = await this.repo.update(wsId, id, input);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) return userNotFound();
    await logActorAudit(this.audit, actor, {
      action: "users.update",
      resource: "users",
      targetId: id,
      metadata: { ...input },
    });
    return ok(updatedRes.data);
  }

  private async applySetStatus(
    actor: AuthContextUser,
    id: string,
    status: UserStatus,
  ) {
    const wsId = actor.activeWorkspaceId;
    if (actor.id === id && status === "suspended") {
      return err({
        type: "SELF_ACTION_FORBIDDEN",
        message: "You cannot suspend your own account",
      } as const);
    }
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target, allRoles, allGroups } = manageCheck.data;
    const isAdmin = isEffectiveTenantAdmin(target, allRoles, allGroups);
    if (status === "suspended" && isAdmin && target.status === "active") {
      const guard = await assertTenantAdminSurvives(
        this.repo,
        wsId,
        { excludeMemberUserId: id },
        "Cannot suspend the last active tenant admin",
      );
      if (!guard.ok) return guard;
    }
    const updatedRes = await this.repo.setStatus(wsId, id, status);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) return userNotFound();
    await logActorAudit(this.audit, actor, {
      action: "users.status",
      resource: "users",
      targetId: id,
      metadata: { status },
    });
    return ok(updatedRes.data);
  }

  async setStatus(actor: AuthContextUser, id: string, status: UserStatus) {
    const wsId = actor.activeWorkspaceId;
    const updatedRes = await this.applySetStatus(actor, id, status);
    if (!updatedRes.ok) return updatedRes;
    const bumpRes = await this.bumpAuthz(wsId);
    if (!bumpRes.ok) return bumpRes;
    return updatedRes;
  }

  async assignRoles(actor: AuthContextUser, id: string, roleIds: string[]) {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target, allRoles, allGroups } = manageCheck.data;
    const roleCheck = checkCanAssignRoles(actor, roleIds, allRoles);
    if (!roleCheck.ok) return roleCheck;
    if (
      isEffectiveTenantAdmin(target, allRoles, allGroups) &&
      target.status === "active"
    ) {
      const guard = await assertTenantAdminSurvives(
        this.repo,
        wsId,
        { userRoleOverride: { userId: id, roleIds } },
        "Cannot remove tenant_admin from the last active admin",
      );
      if (!guard.ok) return guard;
    }
    const updatedRes = await this.repo.assignRoles(wsId, id, roleIds);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) return userNotFound();
    await logActorAudit(this.audit, actor, {
      action: "users.assignRoles",
      resource: "users",
      targetId: id,
      metadata: { roleIds },
    });
    await this.notifications.dispatch({
      workspaceId: wsId,
      userId: id,
      titleKey: "notifications.rolesUpdated",
      bodyParams: { count: roleIds.length },
      type: "security",
      category: "security",
      actorId: actor.id,
      actorName: actor.name,
      entityType: "user",
      entityId: id,
      actionUrl: `/dashboard/users?focus=${id}`,
    });
    const bumpRes = await this.bumpAuthz(wsId);
    if (!bumpRes.ok) return bumpRes;
    return ok(updatedRes.data);
  }

  async bulkSetStatus(
    actor: AuthContextUser,
    ids: string[],
    status: UserStatus,
  ) {
    const wsId = actor.activeWorkspaceId;
    for (const id of ids) {
      const res = await this.applySetStatus(actor, id, status);
      if (!res.ok) return res;
    }
    const bumpRes = await this.bumpAuthz(wsId);
    if (!bumpRes.ok) return bumpRes;
    return ok({ affected: ids.length });
  }

  async assignGroups(actor: AuthContextUser, id: string, groupIds: string[]) {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { allRoles, allGroups, target } = manageCheck.data;
    const groupCheck = assertActorCanAssignGroups(
      actor,
      groupIds,
      allRoles,
      allGroups,
    );
    if (!groupCheck.ok) return groupCheck;
    if (
      isEffectiveTenantAdmin(target, allRoles, allGroups) &&
      target.status === "active"
    ) {
      const guard = await assertTenantAdminSurvives(
        this.repo,
        wsId,
        { userGroupOverride: { userId: id, groupIds } },
        "Cannot remove the last active tenant admin",
      );
      if (!guard.ok) return guard;
    }
    const updatedRes = await this.repo.assignGroups(wsId, id, groupIds);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) return userNotFound();
    await logActorAudit(this.audit, actor, {
      action: "users.assignGroups",
      resource: "users",
      targetId: id,
      metadata: { groupIds },
    });
    const bumpRes = await this.bumpAuthz(wsId);
    if (!bumpRes.ok) return bumpRes;
    return ok(updatedRes.data);
  }

  async resetPassword(
    actor: AuthContextUser,
    id: string,
    newPassword: string,
  ): Promise<Result<void, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const scopeRes = await this.assertGlobalCredentialScoped(wsId, id);
    if (!scopeRes.ok) return scopeRes;
    const policyRes = await assertWorkspacePasswordPolicy(
      this.db,
      wsId,
      newPassword,
    );
    if (!policyRes.ok) return policyRes;
    const resetRes = await this.repo.resetPassword(wsId, id, newPassword);
    if (!resetRes.ok) return resetRes;
    if (!resetRes.data) return userNotFound();
    await logActorAudit(this.audit, actor, {
      action: "users.resetPassword",
      resource: "users",
      targetId: id,
      metadata: null,
    });
    return ok(undefined);
  }

  async removeMembership(
    actor: AuthContextUser,
    id: string,
  ): Promise<Result<void, DomainError>> {
    const wsId = actor.activeWorkspaceId;
    if (actor.id === id) {
      return err({
        type: "SELF_ACTION_FORBIDDEN",
        message: "You cannot remove yourself from the workspace",
      } as const);
    }
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target, allRoles, allGroups } = manageCheck.data;
    const isAdmin = isEffectiveTenantAdmin(target, allRoles, allGroups);
    if (isAdmin && target.status === "active") {
      const guard = await assertTenantAdminSurvives(
        this.repo,
        wsId,
        { excludeMemberUserId: id },
        "Cannot remove the last active tenant admin",
      );
      if (!guard.ok) return guard;
    }
    const remRes = await this.repo.removeMembership(wsId, id);
    if (!remRes.ok) return remRes;
    if (!remRes.data) return userNotFound();
    await logActorAudit(this.audit, actor, {
      action: "users.removeMember",
      resource: "users",
      targetId: id,
      severity: "warning",
      metadata: { removed: true },
    });
    const bumpRes = await this.bumpAuthz(wsId);
    if (!bumpRes.ok) return bumpRes;
    return ok(undefined);
  }
}

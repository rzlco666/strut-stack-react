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
import type { DomainError } from "../../../lib/domain-error";
import {
  checkCanAssignRoles,
  checkCanManageUserPermissions,
} from "../../../lib/privilege-guard";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../../../shared/ports";
import type { GroupsRepository } from "../../groups/domain/groups.port";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { UsersRepository } from "../domain/users.port";

const isTenantAdminRole = (slug: string) =>
  slug === "tenant_admin" || slug === "super_admin";

export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly rbacRepo: RbacRepository,
    private readonly groupsRepo: GroupsRepository,
  ) {}

  private async checkCanManageTarget(actor: AuthContextUser, targetId: string) {
    const wsId = actor.activeWorkspaceId;
    const targetRes = await this.repo.findById(wsId, targetId);
    if (!targetRes.ok) return targetRes;
    if (!targetRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    const target = targetRes.data;
    const [rbacRes, groupsRes] = await Promise.all([
      this.rbacRepo.list(wsId),
      this.groupsRepo.list(wsId),
    ]);
    if (!rbacRes.ok) return rbacRes;
    if (!groupsRes.ok) return groupsRes;
    const allRoles = rbacRes.data.roles;
    const allGroups = groupsRes.data;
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

  list(workspaceId: string, query: UsersQuery) {
    return this.repo.list(workspaceId, query);
  }

  async create(actor: AuthContextUser, input: CreateUserInput) {
    const wsId = actor.activeWorkspaceId;
    const [rbacRes, groupsRes, seatsRes, limitRes] = await Promise.all([
      this.rbacRepo.list(wsId),
      this.groupsRepo.list(wsId),
      this.repo.countActiveSeats(wsId),
      this.repo.getSeatLimit(wsId),
    ]);
    if (!rbacRes.ok) return rbacRes;
    if (!groupsRes.ok) return groupsRes;
    if (!seatsRes.ok) return seatsRes;
    if (!limitRes.ok) return limitRes;

    if (seatsRes.data >= limitRes.data) {
      return err({
        type: "QUOTA_EXCEEDED",
        message: `Workspace seat limit (${limitRes.data}) reached`,
      } as const);
    }

    const allRoles = rbacRes.data.roles;
    const allGroups = groupsRes.data;
    const roleCheck = checkCanAssignRoles(actor, input.roleIds, allRoles);
    if (!roleCheck.ok) return roleCheck;
    for (const gid of input.groupIds) {
      const grp = allGroups.find((g) => g.id === gid);
      if (!grp) {
        return err({ type: "NOT_FOUND", message: "Group not found" } as const);
      }
      const grpRoleCheck = checkCanAssignRoles(actor, grp.roleIds, allRoles);
      if (!grpRoleCheck.ok) return grpRoleCheck;
    }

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
      const addedRes = await this.repo.addExistingMember(
        wsId,
        existingGlobal.data.id,
        input.roleIds,
        input.groupIds,
      );
      if (!addedRes.ok) return addedRes;
      if (!addedRes.data) {
        return err({ type: "NOT_FOUND", message: "User not found" } as const);
      }
      await this.audit.log({
        workspaceId: wsId,
        actorId: actor.id,
        actorEmail: actor.email,
        action: "users.addMember",
        resource: "users",
        targetId: addedRes.data.id,
        metadata: { email: addedRes.data.email },
      });
      return ok(addedRes.data);
    }

    const createdRes = await this.repo.create(wsId, input);
    if (!createdRes.ok) return createdRes;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.create",
      resource: "users",
      targetId: createdRes.data.id,
      metadata: { email: createdRes.data.email },
    });
    return createdRes;
  }

  async update(actor: AuthContextUser, id: string, input: UpdateUserInput) {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const updatedRes = await this.repo.update(wsId, id, input);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.update",
      resource: "users",
      targetId: id,
      metadata: { ...input },
    });
    return ok(updatedRes.data);
  }

  async setStatus(actor: AuthContextUser, id: string, status: UserStatus) {
    const wsId = actor.activeWorkspaceId;
    if (actor.id === id && status === "suspended") {
      return err({
        type: "SELF_ACTION_FORBIDDEN",
        message: "You cannot suspend your own account",
      } as const);
    }
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target } = manageCheck.data;
    const isAdmin = target.roles.some((r) => isTenantAdminRole(r.slug));
    if (status === "suspended" && isAdmin) {
      const countRes = await this.repo.countActiveTenantAdmins(wsId);
      if (!countRes.ok) return countRes;
      if (countRes.data <= 1) {
        return err({
          type: "LAST_SUPER_ADMIN_PROTECTED",
          message: "Cannot suspend the last active tenant admin",
        } as const);
      }
    }
    const updatedRes = await this.repo.setStatus(wsId, id, status);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.status",
      resource: "users",
      targetId: id,
      metadata: { status },
    });
    return ok(updatedRes.data);
  }

  async assignRoles(actor: AuthContextUser, id: string, roleIds: string[]) {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target, allRoles } = manageCheck.data;
    const roleCheck = checkCanAssignRoles(actor, roleIds, allRoles);
    if (!roleCheck.ok) return roleCheck;
    const adminRole = allRoles.find((r) => isTenantAdminRole(r.slug));
    const wasAdmin = target.roles.some((r) => isTenantAdminRole(r.slug));
    const keepsAdmin = adminRole ? roleIds.includes(adminRole.id) : false;
    if (wasAdmin && !keepsAdmin) {
      const countRes = await this.repo.countActiveTenantAdmins(wsId);
      if (!countRes.ok) return countRes;
      if (countRes.data <= 1) {
        return err({
          type: "LAST_SUPER_ADMIN_PROTECTED",
          message: "Cannot remove tenant_admin from the last active admin",
        } as const);
      }
    }
    const updatedRes = await this.repo.assignRoles(wsId, id, roleIds);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await Promise.all([
      this.audit.log({
        workspaceId: wsId,
        actorId: actor.id,
        actorEmail: actor.email,
        action: "users.assignRoles",
        resource: "users",
        targetId: id,
        metadata: { roleIds },
      }),
      this.notifications.dispatch({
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
      }),
    ]);
    return ok(updatedRes.data);
  }

  async bulkSetStatus(
    actor: AuthContextUser,
    ids: string[],
    status: UserStatus,
  ) {
    for (const id of ids) {
      const res = await this.setStatus(actor, id, status);
      if (!res.ok) return res;
    }
    return ok({ affected: ids.length });
  }

  async assignGroups(actor: AuthContextUser, id: string, groupIds: string[]) {
    const wsId = actor.activeWorkspaceId;
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { allRoles, allGroups } = manageCheck.data;
    for (const gid of groupIds) {
      const grp = allGroups.find((g) => g.id === gid);
      if (!grp) {
        return err({ type: "NOT_FOUND", message: "Group not found" } as const);
      }
      const roleCheck = checkCanAssignRoles(actor, grp.roleIds, allRoles);
      if (!roleCheck.ok) return roleCheck;
    }
    const updatedRes = await this.repo.assignGroups(wsId, id, groupIds);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.assignGroups",
      resource: "users",
      targetId: id,
      metadata: { groupIds },
    });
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
    const resetRes = await this.repo.resetPassword(wsId, id, newPassword);
    if (!resetRes.ok) return resetRes;
    if (!resetRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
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
    const { target } = manageCheck.data;
    const isAdmin = target.roles.some((r) => isTenantAdminRole(r.slug));
    if (isAdmin && target.status === "active") {
      const countRes = await this.repo.countActiveTenantAdmins(wsId);
      if (!countRes.ok) return countRes;
      if (countRes.data <= 1) {
        return err({
          type: "LAST_SUPER_ADMIN_PROTECTED",
          message: "Cannot remove the last active tenant admin",
        } as const);
      }
    }
    const remRes = await this.repo.removeMembership(wsId, id);
    if (!remRes.ok) return remRes;
    if (!remRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.removeMember",
      resource: "users",
      targetId: id,
      severity: "warning",
      metadata: { removed: true },
    });
    return ok(undefined);
  }
}

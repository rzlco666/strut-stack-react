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

export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly rbacRepo: RbacRepository,
    private readonly groupsRepo: GroupsRepository,
  ) {}

  private async checkCanManageTarget(actor: AuthContextUser, targetId: string) {
    const targetRes = await this.repo.findById(targetId);
    if (!targetRes.ok) return targetRes;
    if (!targetRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    const target = targetRes.data;
    const [rbacRes, groupsRes] = await Promise.all([
      this.rbacRepo.list(),
      this.groupsRepo.list(),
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

  list(query: UsersQuery) {
    return this.repo.list(query);
  }

  async create(actor: AuthContextUser, input: CreateUserInput) {
    const [rbacRes, groupsRes] = await Promise.all([
      this.rbacRepo.list(),
      this.groupsRepo.list(),
    ]);
    if (!rbacRes.ok) return rbacRes;
    if (!groupsRes.ok) return groupsRes;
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
    const createdRes = await this.repo.create(input);
    if (!createdRes.ok) return createdRes;
    await this.audit.log({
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
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const updatedRes = await this.repo.update(id, input);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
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
    if (actor.id === id && status === "suspended") {
      return err({
        type: "SELF_ACTION_FORBIDDEN",
        message: "You cannot suspend your own account",
      } as const);
    }
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target } = manageCheck.data;
    const isSuperAdmin = target.roles.some((r) => r.slug === "super_admin");
    if (status === "suspended" && isSuperAdmin) {
      const countRes = await this.repo.countActiveSuperAdmins();
      if (!countRes.ok) return countRes;
      if (countRes.data <= 1) {
        return err({
          type: "LAST_SUPER_ADMIN_PROTECTED",
          message: "Cannot suspend the last active super admin",
        } as const);
      }
    }
    const updatedRes = await this.repo.setStatus(id, status);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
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
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const { target, allRoles } = manageCheck.data;
    const roleCheck = checkCanAssignRoles(actor, roleIds, allRoles);
    if (!roleCheck.ok) return roleCheck;
    const superRole = allRoles.find((r) => r.slug === "super_admin");
    const wasSuper = target.roles.some((r) => r.slug === "super_admin");
    const keepsSuper = superRole ? roleIds.includes(superRole.id) : false;
    if (wasSuper && !keepsSuper) {
      const countRes = await this.repo.countActiveSuperAdmins();
      if (!countRes.ok) return countRes;
      if (countRes.data <= 1) {
        return err({
          type: "LAST_SUPER_ADMIN_PROTECTED",
          message: "Cannot remove super_admin from the last active super admin",
        } as const);
      }
    }
    const updatedRes = await this.repo.assignRoles(id, roleIds);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await Promise.all([
      this.audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "users.assignRoles",
        resource: "users",
        targetId: id,
        metadata: { roleIds },
      }),
      this.notifications.dispatch({
        userId: id,
        titleKey: "notifications.rolesUpdated",
        bodyParams: { count: roleIds.length },
        type: "security",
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
    const updatedRes = await this.repo.assignGroups(id, groupIds);
    if (!updatedRes.ok) return updatedRes;
    if (!updatedRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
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
    const manageCheck = await this.checkCanManageTarget(actor, id);
    if (!manageCheck.ok) return manageCheck;
    const resetRes = await this.repo.resetPassword(id, newPassword);
    if (!resetRes.ok) return resetRes;
    if (!resetRes.data) {
      return err({ type: "NOT_FOUND", message: "User not found" } as const);
    }
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.resetPassword",
      resource: "users",
      targetId: id,
      metadata: null,
    });
    return ok(undefined);
  }
}

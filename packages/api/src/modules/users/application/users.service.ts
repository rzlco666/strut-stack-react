import {
  type CreateUserInput,
  resolveEffectivePermissions,
  type UpdateUserInput,
  type UserStatus,
  type UsersQuery,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import {
  assertCanAssignRoles,
  assertCanManageUserPermissions,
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

  private async assertCanManageTarget(
    actor: AuthContextUser,
    targetId: string,
  ) {
    const target = await this.repo.findById(targetId);
    if (!target) throw new AppError("NOT_FOUND", "User not found", 404);
    const [{ roles: allRoles }, allGroups] = await Promise.all([
      this.rbacRepo.list(),
      this.groupsRepo.list(),
    ]);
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
    assertCanManageUserPermissions(
      actor,
      resolveEffectivePermissions(directPerms, groupPerms),
    );
    return { target, allRoles, allGroups };
  }

  list(query: UsersQuery) {
    return this.repo.list(query);
  }

  async create(actor: AuthContextUser, input: CreateUserInput) {
    const [{ roles: allRoles }, allGroups] = await Promise.all([
      this.rbacRepo.list(),
      this.groupsRepo.list(),
    ]);
    assertCanAssignRoles(actor, input.roleIds, allRoles);
    for (const gid of input.groupIds) {
      const grp = allGroups.find((g) => g.id === gid);
      if (!grp) throw new AppError("NOT_FOUND", "Group not found", 404);
      assertCanAssignRoles(actor, grp.roleIds, allRoles);
    }
    const created = await this.repo.create(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.create",
      resource: "users",
      targetId: created.id,
      metadata: { email: created.email },
    });
    return created;
  }

  async update(actor: AuthContextUser, id: string, input: UpdateUserInput) {
    await this.assertCanManageTarget(actor, id);
    const updated = await this.repo.update(id, input);
    if (!updated) throw new AppError("NOT_FOUND", "User not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.update",
      resource: "users",
      targetId: id,
      metadata: input as Record<string, unknown>,
    });
    return updated;
  }

  async setStatus(actor: AuthContextUser, id: string, status: UserStatus) {
    if (actor.id === id && status === "suspended") {
      throw new AppError(
        "SELF_ACTION_FORBIDDEN",
        "You cannot suspend your own account",
        400,
      );
    }
    const { target } = await this.assertCanManageTarget(actor, id);
    const isSuperAdmin = target.roles.some((r) => r.slug === "super_admin");
    if (status === "suspended" && isSuperAdmin) {
      const activeCount = await this.repo.countActiveSuperAdmins();
      if (activeCount <= 1) {
        throw new AppError(
          "LAST_SUPER_ADMIN_PROTECTED",
          "Cannot suspend the last active super admin",
          400,
        );
      }
    }
    const updated = await this.repo.setStatus(id, status);
    if (!updated) throw new Error("Failed to update user status");
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.status",
      resource: "users",
      targetId: id,
      metadata: { status },
    });
    return updated;
  }

  async assignRoles(actor: AuthContextUser, id: string, roleIds: string[]) {
    const { target, allRoles } = await this.assertCanManageTarget(actor, id);
    assertCanAssignRoles(actor, roleIds, allRoles);
    const superRole = allRoles.find((r) => r.slug === "super_admin");
    const wasSuper = target.roles.some((r) => r.slug === "super_admin");
    const keepsSuper = superRole ? roleIds.includes(superRole.id) : false;
    if (wasSuper && !keepsSuper) {
      const activeCount = await this.repo.countActiveSuperAdmins();
      if (activeCount <= 1) {
        throw new AppError(
          "LAST_SUPER_ADMIN_PROTECTED",
          "Cannot remove super_admin from the last active super admin",
          400,
        );
      }
    }
    const updated = await this.repo.assignRoles(id, roleIds);
    if (!updated) throw new Error("Failed to assign roles");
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
    return updated;
  }

  async bulkSetStatus(
    actor: AuthContextUser,
    ids: string[],
    status: UserStatus,
  ) {
    for (const id of ids) {
      await this.setStatus(actor, id, status);
    }
    return { affected: ids.length };
  }

  async assignGroups(actor: AuthContextUser, id: string, groupIds: string[]) {
    const { allRoles, allGroups } = await this.assertCanManageTarget(actor, id);
    for (const gid of groupIds) {
      const grp = allGroups.find((g) => g.id === gid);
      if (!grp) throw new AppError("NOT_FOUND", "Group not found", 404);
      assertCanAssignRoles(actor, grp.roleIds, allRoles);
    }
    const updated = await this.repo.assignGroups(id, groupIds);
    if (!updated) throw new AppError("NOT_FOUND", "User not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.assignGroups",
      resource: "users",
      targetId: id,
      metadata: { groupIds },
    });
    return updated;
  }

  async resetPassword(actor: AuthContextUser, id: string, newPassword: string) {
    await this.assertCanManageTarget(actor, id);
    const ok = await this.repo.resetPassword(id, newPassword);
    if (!ok) throw new AppError("NOT_FOUND", "User not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.resetPassword",
      resource: "users",
      targetId: id,
      metadata: null,
    });
  }
}

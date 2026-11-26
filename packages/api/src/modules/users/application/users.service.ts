import type {
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  UsersQuery,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../../../shared/ports";
import type { UsersRepository } from "../domain/users.port";

export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
  ) {}

  list(query: UsersQuery) {
    return this.repo.list(query);
  }

  async create(actor: AuthContextUser, input: CreateUserInput) {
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
    const target = await this.repo.findById(id);
    if (!target) throw new AppError("NOT_FOUND", "User not found", 404);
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
    const target = await this.repo.findById(id);
    if (!target) throw new AppError("NOT_FOUND", "User not found", 404);
    const wasSuper = target.roles.some((r) => r.slug === "super_admin");
    const keepsSuper = roleIds.includes("role_super_admin");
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
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "users.assignRoles",
      resource: "users",
      targetId: id,
      metadata: { roleIds },
    });
    await this.notifications.dispatch({
      userId: id,
      titleKey: "notifications.rolesUpdated",
      bodyParams: { count: roleIds.length },
      type: "security",
    });
    return updated;
  }

  async assignGroups(actor: AuthContextUser, id: string, groupIds: string[]) {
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

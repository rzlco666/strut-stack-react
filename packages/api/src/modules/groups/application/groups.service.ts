import {
  type CreateGroupInput,
  err,
  ok,
  type Result,
  type UpdateGroupInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import { checkCanAssignRoles } from "../../../lib/privilege-guard";
import type {
  AuditLogger,
  AuthContextUser,
  NotificationDispatcher,
} from "../../../shared/ports";
import type { RbacRepository } from "../../rbac/domain/rbac.port";
import type { GroupsRepository } from "../domain/groups.port";

export class GroupsService {
  constructor(
    private readonly repo: GroupsRepository,
    private readonly audit: AuditLogger,
    private readonly notifications: NotificationDispatcher,
    private readonly rbacRepo: RbacRepository,
  ) {}

  list() {
    return this.repo.list();
  }

  async create(actor: AuthContextUser, input: CreateGroupInput) {
    const res = await this.repo.create(input);
    if (!res.ok) return res;
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "groups.create",
      resource: "groups",
      targetId: res.data.id,
      metadata: { name: res.data.name },
    });
    return res;
  }

  async update(id: string, input: UpdateGroupInput) {
    const res = await this.repo.update(id, input);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    return ok(res.data);
  }

  async remove(id: string): Promise<Result<void, DomainError>> {
    const res = await this.repo.remove(id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    return ok(undefined);
  }

  async setMembers(actor: AuthContextUser, id: string, userIds: string[]) {
    const res = await this.repo.setMembers(id, userIds);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "groups.setMembers",
      resource: "groups",
      targetId: res.data.id,
      metadata: { memberIds: res.data.memberIds },
    });
    return ok(res.data);
  }

  async setRoles(actor: AuthContextUser, id: string, roleIds: string[]) {
    const rolesRes = await this.rbacRepo.list();
    if (!rolesRes.ok) return rolesRes;
    const roleCheck = checkCanAssignRoles(actor, roleIds, rolesRes.data.roles);
    if (!roleCheck.ok) return roleCheck;
    const res = await this.repo.setRoles(id, roleIds);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    const updated = res.data;
    await Promise.all([
      this.audit.log({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "groups.setRoles",
        resource: "groups",
        targetId: updated.id,
        metadata: { roleIds: updated.roleIds },
      }),
      ...updated.memberIds.map((uid) =>
        this.notifications.dispatch({
          userId: uid,
          titleKey: "notifications.groupRolesUpdated",
          bodyParams: { groupName: updated.name },
          type: "security",
        }),
      ),
    ]);
    return ok(updated);
  }
}

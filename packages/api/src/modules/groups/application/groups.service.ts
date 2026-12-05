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

  list(workspaceId: string) {
    return this.repo.list(workspaceId);
  }

  async create(actor: AuthContextUser, input: CreateGroupInput) {
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.create(wsId, input);
    if (!res.ok) return res;
    await this.audit.log({
      workspaceId: wsId,
      actorId: actor.id,
      actorEmail: actor.email,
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
    const groupsRes = await this.repo.list(wsId);
    if (!groupsRes.ok) return groupsRes;
    const group = groupsRes.data.find((g) => g.id === id);
    if (!group) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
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
    const res = await this.repo.remove(actor.activeWorkspaceId, id);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    await this.audit.log({
      workspaceId: actor.activeWorkspaceId,
      actorId: actor.id,
      actorEmail: actor.email,
      action: "groups.remove",
      resource: "groups",
      targetId: id,
      metadata: { name: ceiling.data.group.name },
    });
    return ok(undefined);
  }

  async setMembers(actor: AuthContextUser, id: string, userIds: string[]) {
    const ceiling = await this.requireGroupPrivilegeCeiling(actor, id);
    if (!ceiling.ok) return ceiling;
    const wsId = actor.activeWorkspaceId;
    const res = await this.repo.setMembers(wsId, id, userIds);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    await this.audit.log({
      workspaceId: wsId,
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
    const ceiling = await this.requireGroupPrivilegeCeiling(actor, id);
    if (!ceiling.ok) return ceiling;
    const wsId = actor.activeWorkspaceId;
    const roleCheck = checkCanAssignRoles(actor, roleIds, ceiling.data.roles);
    if (!roleCheck.ok) return roleCheck;
    const res = await this.repo.setRoles(wsId, id, roleIds);
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "Group not found" } as const);
    }
    const updated = res.data;
    await Promise.all([
      this.audit.log({
        workspaceId: wsId,
        actorId: actor.id,
        actorEmail: actor.email,
        action: "groups.setRoles",
        resource: "groups",
        targetId: updated.id,
        metadata: { roleIds: updated.roleIds },
      }),
      ...updated.memberIds.map((uid) =>
        this.notifications.dispatch({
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
        }),
      ),
    ]);
    return ok(updated);
  }
}

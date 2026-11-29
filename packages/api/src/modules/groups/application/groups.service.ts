import type { CreateGroupInput } from "@strut/core";
import { AppError } from "../../../lib/errors";
import { assertCanAssignRoles } from "../../../lib/privilege-guard";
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
    const created = await this.repo.create(input);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "groups.create",
      resource: "groups",
      targetId: created.id,
      metadata: { name: created.name },
    });
    return created;
  }

  async update(id: string, input: Partial<CreateGroupInput>) {
    const updated = await this.repo.update(id, input);
    if (!updated) throw new AppError("NOT_FOUND", "Group not found", 404);
    return updated;
  }

  async remove(id: string) {
    const ok = await this.repo.remove(id);
    if (!ok) throw new AppError("NOT_FOUND", "Group not found", 404);
  }

  async setMembers(actor: AuthContextUser, id: string, userIds: string[]) {
    const updated = await this.repo.setMembers(id, userIds);
    if (!updated) throw new AppError("NOT_FOUND", "Group not found", 404);
    await this.audit.log({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "groups.setMembers",
      resource: "groups",
      targetId: updated.id,
      metadata: { memberIds: updated.memberIds },
    });
    return updated;
  }

  async setRoles(actor: AuthContextUser, id: string, roleIds: string[]) {
    const { roles: allRoles } = await this.rbacRepo.list();
    assertCanAssignRoles(actor, roleIds, allRoles);
    const updated = await this.repo.setRoles(id, roleIds);
    if (!updated) throw new AppError("NOT_FOUND", "Group not found", 404);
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
    return updated;
  }
}

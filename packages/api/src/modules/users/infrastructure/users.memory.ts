import {
  type CreateUserInput,
  ok,
  type UpdateUserInput,
  type UserStatus,
  type UserSummary,
  type UsersQuery,
} from "@strut/core";
import type { MemoryStore } from "../../../shared/memory-store";
import type { UsersRepository } from "../domain/users.port";

function buildSummary(
  store: MemoryStore,
  workspaceId: string,
  userId: string,
): UserSummary | null {
  const u = store.users.find((x) => x.id === userId);
  const mem = store.workspaceMembers.find(
    (m) => m.workspaceId === workspaceId && m.userId === userId,
  );
  if (!u || !mem) return null;
  const rIds =
    store.userRoles.get(`${workspaceId}:${userId}`) ?? new Set<string>();
  const roles = store.roles
    .filter((r) => r.workspaceId === workspaceId && rIds.has(r.id))
    .map((r) => ({ id: r.id, slug: r.slug, name: r.name }));
  const groups = store.groups
    .filter(
      (g) => g.workspaceId === workspaceId && g.memberIds.includes(userId),
    )
    .map((g) => ({ id: g.id, name: g.name }));
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    status: mem.status,
    isPlatformAdmin: u.isPlatformAdmin,
    department: u.department ?? null,
    jobTitle: u.jobTitle ?? null,
    roles,
    groups,
    createdAt: u.createdAt,
  };
}

export class MemoryUsersRepository implements UsersRepository {
  constructor(private readonly store: MemoryStore) {}

  async list(workspaceId: string, query: UsersQuery) {
    const members = this.store.workspaceMembers.filter(
      (m) => m.workspaceId === workspaceId,
    );
    const items = members
      .map((m) => buildSummary(this.store, workspaceId, m.userId))
      .filter((u): u is UserSummary => Boolean(u))
      .filter((u) => {
        if (query.status && u.status !== query.status) return false;
        if (query.search) {
          const q = query.search.toLowerCase();
          if (
            !u.name.toLowerCase().includes(q) &&
            !u.email.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      });
    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    return ok({ items: items.slice(start, start + query.pageSize), total });
  }

  async findById(workspaceId: string, id: string) {
    return ok(buildSummary(this.store, workspaceId, id));
  }

  async findByEmailGlobal(email: string) {
    const lower = email.trim().toLowerCase();
    const u = this.store.users.find((x) => x.email.toLowerCase() === lower);
    return ok(u ? { id: u.id } : null);
  }

  async countActiveSeats(workspaceId: string) {
    return ok(
      this.store.workspaceMembers.filter(
        (m) => m.workspaceId === workspaceId && m.status === "active",
      ).length,
    );
  }

  async getSeatLimit(workspaceId: string) {
    const ws = this.store.workspaces.find((w) => w.id === workspaceId);
    return ok(ws?.seatLimit ?? 50);
  }

  async countActiveTenantAdmins(workspaceId: string) {
    const adminRoleIds = new Set(
      this.store.roles
        .filter(
          (r) =>
            r.workspaceId === workspaceId &&
            (r.slug === "tenant_admin" || r.slug === "super_admin"),
        )
        .map((r) => r.id),
    );
    const count = this.store.workspaceMembers.filter((m) => {
      if (m.workspaceId !== workspaceId || m.status !== "active") return false;
      const rIds =
        this.store.userRoles.get(`${workspaceId}:${m.userId}`) ?? new Set();
      return Array.from(rIds).some((rid) => adminRoleIds.has(rid));
    }).length;
    return ok(count);
  }

  async create(workspaceId: string, input: CreateUserInput) {
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const passwordHash = await Bun.password.hash(input.password, {
      algorithm: "bcrypt",
      cost: 4,
    });
    this.store.users.push({
      id,
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash,
      status: "active",
      isPlatformAdmin: false,
      department: input.department ?? null,
      jobTitle: input.jobTitle ?? null,
      createdAt: now,
    });
    this.store.workspaceMembers.push({
      workspaceId,
      userId: id,
      status: "active",
      joinedAt: now,
    });
    this.store.userRoles.set(`${workspaceId}:${id}`, new Set(input.roleIds));
    for (const gid of input.groupIds) {
      const grp = this.store.groups.find(
        (g) => g.workspaceId === workspaceId && g.id === gid,
      );
      if (grp && !grp.memberIds.includes(id)) grp.memberIds.push(id);
    }
    const summary = buildSummary(this.store, workspaceId, id);
    if (!summary) throw new Error("Failed to build user summary");
    return ok(summary);
  }

  async addExistingMember(
    workspaceId: string,
    userId: string,
    roleIds: string[],
    groupIds: string[],
  ) {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) return ok(null);
    this.store.workspaceMembers.push({
      workspaceId,
      userId,
      status: "active",
      joinedAt: new Date().toISOString(),
    });
    this.store.userRoles.set(`${workspaceId}:${userId}`, new Set(roleIds));
    for (const gid of groupIds) {
      const grp = this.store.groups.find(
        (g) => g.workspaceId === workspaceId && g.id === gid,
      );
      if (grp && !grp.memberIds.includes(userId)) grp.memberIds.push(userId);
    }
    return ok(buildSummary(this.store, workspaceId, userId));
  }

  async update(workspaceId: string, id: string, input: UpdateUserInput) {
    const mem = this.store.workspaceMembers.find(
      (m) => m.workspaceId === workspaceId && m.userId === id,
    );
    const u = this.store.users.find((x) => x.id === id);
    if (!mem || !u) return ok(null);
    if (input.name !== undefined) u.name = input.name;
    if (input.email !== undefined) u.email = input.email.toLowerCase();
    if (input.department !== undefined) u.department = input.department;
    if (input.jobTitle !== undefined) u.jobTitle = input.jobTitle;
    return ok(buildSummary(this.store, workspaceId, id));
  }

  async setStatus(workspaceId: string, id: string, status: UserStatus) {
    const mem = this.store.workspaceMembers.find(
      (m) => m.workspaceId === workspaceId && m.userId === id,
    );
    if (!mem) return ok(null);
    mem.status = status;
    return ok(buildSummary(this.store, workspaceId, id));
  }

  async assignRoles(workspaceId: string, id: string, roleIds: string[]) {
    const mem = this.store.workspaceMembers.find(
      (m) => m.workspaceId === workspaceId && m.userId === id,
    );
    if (!mem) return ok(null);
    const validIds = new Set(
      this.store.roles
        .filter((r) => r.workspaceId === workspaceId)
        .map((r) => r.id),
    );
    this.store.userRoles.set(
      `${workspaceId}:${id}`,
      new Set(roleIds.filter((rid) => validIds.has(rid))),
    );
    return ok(buildSummary(this.store, workspaceId, id));
  }

  async assignGroups(workspaceId: string, id: string, groupIds: string[]) {
    const mem = this.store.workspaceMembers.find(
      (m) => m.workspaceId === workspaceId && m.userId === id,
    );
    if (!mem) return ok(null);
    const targetSet = new Set(groupIds);
    for (const g of this.store.groups) {
      if (g.workspaceId !== workspaceId) continue;
      g.memberIds = g.memberIds.filter((mid) => mid !== id);
      if (targetSet.has(g.id)) g.memberIds.push(id);
    }
    return ok(buildSummary(this.store, workspaceId, id));
  }

  async resetPassword(workspaceId: string, id: string, newPassword: string) {
    const mem = this.store.workspaceMembers.find(
      (m) => m.workspaceId === workspaceId && m.userId === id,
    );
    const u = this.store.users.find((x) => x.id === id);
    if (!mem || !u) return ok(false);
    u.passwordHash = await Bun.password.hash(newPassword, {
      algorithm: "bcrypt",
      cost: 4,
    });
    this.store.sessions = this.store.sessions.filter((s) => s.userId !== id);
    return ok(true);
  }

  async removeMembership(workspaceId: string, id: string) {
    const idx = this.store.workspaceMembers.findIndex(
      (m) => m.workspaceId === workspaceId && m.userId === id,
    );
    if (idx === -1) return ok(false);
    this.store.workspaceMembers.splice(idx, 1);
    this.store.userRoles.delete(`${workspaceId}:${id}`);
    for (const g of this.store.groups) {
      if (g.workspaceId === workspaceId) {
        g.memberIds = g.memberIds.filter((mid) => mid !== id);
      }
    }
    return ok(true);
  }
}

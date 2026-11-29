import type {
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  UserSummary,
  UsersQuery,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import type { MemoryStore, MemoryUser } from "../../../shared/memory-store";
import type { UsersRepository } from "../domain/users.port";

export class MemoryUsersRepository implements UsersRepository {
  constructor(private readonly store: MemoryStore) {}

  private toSummary(u: MemoryUser): UserSummary {
    const roleIds = this.store.userRoles.get(u.id) ?? new Set<string>();
    const roles = this.store.roles
      .filter((r) => roleIds.has(r.id))
      .map((r) => ({ id: r.id, slug: r.slug, name: r.name }));
    const groups = this.store.groups
      .filter((g) => g.memberIds.includes(u.id))
      .map((g) => ({ id: g.id, name: g.name }));
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      status: u.status,
      roles,
      groups,
      createdAt: u.createdAt,
    };
  }

  async list(query: UsersQuery) {
    const q = query.search?.toLowerCase();
    const filtered = this.store.users.filter((u) => {
      if (query.status && u.status !== query.status) return false;
      if (q && !`${u.name} ${u.email}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const start = (query.page - 1) * query.pageSize;
    return {
      items: filtered
        .slice(start, start + query.pageSize)
        .map((u) => this.toSummary(u)),
      total: filtered.length,
    };
  }

  async findById(id: string) {
    const u = this.store.users.find((x) => x.id === id);
    return u ? this.toSummary(u) : null;
  }

  async countActiveSuperAdmins() {
    const superRole = this.store.roles.find((r) => r.slug === "super_admin");
    if (!superRole) return 0;
    const superGroupUsers = new Set(
      this.store.groups
        .filter((g) => g.roleIds.includes(superRole.id))
        .flatMap((g) => g.memberIds),
    );
    return this.store.users.filter((u) => {
      if (u.status !== "active") return false;
      const rIds = this.store.userRoles.get(u.id);
      return (rIds?.has(superRole.id) ?? false) || superGroupUsers.has(u.id);
    }).length;
  }

  async create(input: CreateUserInput): Promise<UserSummary> {
    if (
      this.store.users.some(
        (u) => u.email.toLowerCase() === input.email.toLowerCase(),
      )
    ) {
      throw new AppError("CONFLICT", "Email already exists", 409);
    }
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const passwordHash = await Bun.password.hash(input.password, {
      algorithm: "bcrypt",
      cost: 4,
    });
    const u: MemoryUser = {
      id,
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    this.store.users.push(u);
    this.store.userRoles.set(id, new Set(input.roleIds));
    for (const gid of input.groupIds) {
      this.store.groups.find((g) => g.id === gid)?.memberIds.push(id);
    }
    return this.toSummary(u);
  }

  async update(id: string, input: UpdateUserInput) {
    const u = this.store.users.find((x) => x.id === id);
    if (!u) return null;
    if (input.name) u.name = input.name;
    if (input.email) u.email = input.email.toLowerCase();
    return this.toSummary(u);
  }

  async setStatus(id: string, status: UserStatus) {
    const u = this.store.users.find((x) => x.id === id);
    if (!u) return null;
    u.status = status;
    return this.toSummary(u);
  }

  async assignRoles(id: string, roleIds: string[]) {
    const u = this.store.users.find((x) => x.id === id);
    if (!u) return null;
    this.store.userRoles.set(id, new Set(roleIds));
    return this.toSummary(u);
  }

  async assignGroups(id: string, groupIds: string[]) {
    const u = this.store.users.find((x) => x.id === id);
    if (!u) return null;
    const gSet = new Set(groupIds);
    for (const g of this.store.groups) {
      const has = g.memberIds.includes(id);
      if (gSet.has(g.id) && !has) g.memberIds.push(id);
      if (!gSet.has(g.id) && has) {
        g.memberIds = g.memberIds.filter((m) => m !== id);
      }
    }
    return this.toSummary(u);
  }

  async resetPassword(id: string, newPassword: string) {
    const u = this.store.users.find((x) => x.id === id);
    if (!u) return false;
    u.passwordHash = await Bun.password.hash(newPassword, {
      algorithm: "bcrypt",
      cost: 4,
    });
    this.store.sessions = this.store.sessions.filter((s) => s.userId !== id);
    return true;
  }
}

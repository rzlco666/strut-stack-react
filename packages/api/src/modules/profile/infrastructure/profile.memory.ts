import type { ActiveSessionDto } from "@strut/core";
import { AppError } from "../../../lib/errors";
import type { MemoryStore } from "../../../shared/memory-store";

export interface ProfileRepository {
  updateName(
    userId: string,
    name: string,
  ): Promise<{ id: string; name: string; email: string }>;
  changePassword(userId: string, current: string, next: string): Promise<void>;
  listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<ActiveSessionDto[]>;
  revokeSession(userId: string, sessionId: string): Promise<void>;
}

export class MemoryProfileRepository implements ProfileRepository {
  constructor(private readonly store: MemoryStore) {}

  async updateName(userId: string, name: string) {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
    u.name = name;
    return { id: u.id, name: u.name, email: u.email };
  }

  async changePassword(userId: string, current: string, next: string) {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
    if (!(await Bun.password.verify(current, u.passwordHash))) {
      throw new AppError("UNAUTHORIZED", "Current password is incorrect", 401);
    }
    u.passwordHash = await Bun.password.hash(next, {
      algorithm: "bcrypt",
      cost: 4,
    });
  }

  async listSessions(userId: string, currentSessionId: string) {
    return this.store.sessions
      .filter((s) => s.userId === userId)
      .map((s) => ({
        id: s.id,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        expiresAt: s.expiresAt,
        createdAt: s.createdAt,
        isCurrent: s.id === currentSessionId,
      }));
  }

  async revokeSession(userId: string, sessionId: string) {
    this.store.sessions = this.store.sessions.filter(
      (s) => !(s.userId === userId && s.id === sessionId),
    );
  }
}

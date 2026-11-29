import {
  err,
  type NotificationPrefs,
  ok,
  type Result,
  type UpdateNotificationPrefsInput,
  type UpdateProfileInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";
import type { MemoryStore } from "../../../shared/memory-store";
import type { ProfileRepository } from "../domain/profile.port";

const DEFAULT_PREFS: NotificationPrefs = {
  securityAlerts: true,
  recordUpdates: true,
  roleChanges: true,
  systemDigest: false,
};

export class MemoryProfileRepository implements ProfileRepository {
  constructor(private readonly store: MemoryStore) {}

  async updateName(
    userId: string,
    name: string,
    extra?: Pick<UpdateProfileInput, "department" | "jobTitle">,
  ): Promise<Result<{ id: string; name: string; email: string }, DomainError>> {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) return err({ type: "NOT_FOUND", message: "User not found" });
    u.name = name;
    if (extra?.department !== undefined) u.department = extra.department;
    if (extra?.jobTitle !== undefined) u.jobTitle = extra.jobTitle;
    return ok({ id: u.id, name: u.name, email: u.email });
  }

  async changePassword(
    userId: string,
    current: string,
    next: string,
    currentSessionId?: string,
  ): Promise<Result<void, DomainError>> {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) return err({ type: "NOT_FOUND", message: "User not found" });
    if (!(await Bun.password.verify(current, u.passwordHash))) {
      return err({
        type: "UNAUTHORIZED",
        message: "Current password is incorrect",
      });
    }
    u.passwordHash = await Bun.password.hash(next, {
      algorithm: "bcrypt",
      cost: 4,
    });
    if (currentSessionId) {
      await this.revokeOtherSessions(userId, currentSessionId);
    }
    return ok(undefined);
  }

  async listSessions(userId: string, currentSessionId: string) {
    return ok(
      this.store.sessions
        .filter((s) => s.userId === userId)
        .map((s) => ({
          id: s.id,
          ipAddress: s.ipAddress,
          userAgent: s.userAgent,
          expiresAt: s.expiresAt,
          createdAt: s.createdAt,
          isCurrent: s.id === currentSessionId,
        })),
    );
  }

  async revokeSession(userId: string, sessionId: string) {
    this.store.sessions = this.store.sessions.filter(
      (s) => !(s.userId === userId && s.id === sessionId),
    );
    return ok(undefined);
  }

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    this.store.sessions = this.store.sessions.filter(
      (s) => !(s.userId === userId && s.id !== currentSessionId),
    );
    return ok(undefined);
  }

  async getNotificationPrefs(userId: string) {
    return ok(this.store.notificationPrefs.get(userId) ?? { ...DEFAULT_PREFS });
  }

  async updateNotificationPrefs(
    userId: string,
    input: UpdateNotificationPrefsInput,
  ) {
    const curRes = await this.getNotificationPrefs(userId);
    if (!curRes.ok) return curRes;
    const next = {
      securityAlerts: input.securityAlerts ?? curRes.data.securityAlerts,
      recordUpdates: input.recordUpdates ?? curRes.data.recordUpdates,
      roleChanges: input.roleChanges ?? curRes.data.roleChanges,
      systemDigest: input.systemDigest ?? curRes.data.systemDigest,
    };
    this.store.notificationPrefs.set(userId, next);
    return ok(next);
  }
}

import type {
  ActiveSessionDto,
  NotificationPrefs,
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
} from "@strut/core";
import { AppError } from "../../../lib/errors";
import type { MemoryStore } from "../../../shared/memory-store";

const DEFAULT_PREFS: NotificationPrefs = {
  securityAlerts: true,
  recordUpdates: true,
  roleChanges: true,
  systemDigest: false,
};

export interface ProfileRepository {
  updateName(
    userId: string,
    name: string,
    extra?: Pick<UpdateProfileInput, "department" | "jobTitle">,
  ): Promise<{ id: string; name: string; email: string }>;
  changePassword(
    userId: string,
    current: string,
    next: string,
    currentSessionId?: string,
  ): Promise<void>;
  listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<ActiveSessionDto[]>;
  revokeSession(userId: string, sessionId: string): Promise<void>;
  revokeOtherSessions(userId: string, currentSessionId: string): Promise<void>;
  getNotificationPrefs(userId: string): Promise<NotificationPrefs>;
  updateNotificationPrefs(
    userId: string,
    input: UpdateNotificationPrefsInput,
  ): Promise<NotificationPrefs>;
}

export class MemoryProfileRepository implements ProfileRepository {
  constructor(private readonly store: MemoryStore) {}

  async updateName(
    userId: string,
    name: string,
    extra?: Pick<UpdateProfileInput, "department" | "jobTitle">,
  ) {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
    u.name = name;
    if (extra?.department !== undefined) u.department = extra.department;
    if (extra?.jobTitle !== undefined) u.jobTitle = extra.jobTitle;
    return { id: u.id, name: u.name, email: u.email };
  }

  async changePassword(
    userId: string,
    current: string,
    next: string,
    currentSessionId?: string,
  ) {
    const u = this.store.users.find((x) => x.id === userId);
    if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
    if (!(await Bun.password.verify(current, u.passwordHash))) {
      throw new AppError("UNAUTHORIZED", "Current password is incorrect", 401);
    }
    u.passwordHash = await Bun.password.hash(next, {
      algorithm: "bcrypt",
      cost: 4,
    });
    if (currentSessionId) {
      await this.revokeOtherSessions(userId, currentSessionId);
    }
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

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    this.store.sessions = this.store.sessions.filter(
      (s) => !(s.userId === userId && s.id !== currentSessionId),
    );
  }

  async getNotificationPrefs(userId: string): Promise<NotificationPrefs> {
    return this.store.notificationPrefs.get(userId) ?? { ...DEFAULT_PREFS };
  }

  async updateNotificationPrefs(
    userId: string,
    input: UpdateNotificationPrefsInput,
  ): Promise<NotificationPrefs> {
    const cur = await this.getNotificationPrefs(userId);
    const next = { ...cur, ...input };
    this.store.notificationPrefs.set(userId, next);
    return next;
  }
}

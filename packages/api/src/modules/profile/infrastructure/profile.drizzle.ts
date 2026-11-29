import type {
  NotificationPrefs,
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  account,
  notificationPrefs,
  session,
  user as userTable,
} from "@strut/db/schema";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { AppError } from "../../../lib/errors";
import type { ProfileRepository } from "../domain/profile.port";

export class DrizzleProfileRepository implements ProfileRepository {
  constructor(private readonly db: StrutDb) {}

  async updateName(
    userId: string,
    name: string,
    extra?: Pick<UpdateProfileInput, "department" | "jobTitle">,
  ) {
    const [u] = await this.db
      .update(userTable)
      .set({
        name,
        ...(extra?.department !== undefined
          ? { department: extra.department }
          : {}),
        ...(extra?.jobTitle !== undefined ? { jobTitle: extra.jobTitle } : {}),
        updatedAt: new Date(),
      })
      .where(eq(userTable.id, userId))
      .returning({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
      });
    if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
    return u;
  }

  async changePassword(
    userId: string,
    current: string,
    next: string,
    currentSessionId?: string,
  ) {
    const [acc] = await this.db
      .select({ id: account.id, password: account.password })
      .from(account)
      .where(
        and(eq(account.userId, userId), eq(account.providerId, "credential")),
      );
    if (!acc?.password || !(await Bun.password.verify(current, acc.password))) {
      throw new AppError("UNAUTHORIZED", "Current password is incorrect", 401);
    }
    const hash = await Bun.password.hash(next, {
      algorithm: "bcrypt",
      cost: 10,
    });
    await this.db
      .update(account)
      .set({ password: hash, updatedAt: new Date() })
      .where(eq(account.id, acc.id));
    if (currentSessionId) {
      await this.revokeOtherSessions(userId, currentSessionId);
    }
  }

  async listSessions(userId: string, currentSessionId: string) {
    const rows = await this.db
      .select({
        id: session.id,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        expiresAt: session.expiresAt,
        createdAt: session.createdAt,
      })
      .from(session)
      .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
      .orderBy(desc(session.createdAt))
      .limit(50);
    return rows.map((s) => ({
      id: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.db
      .delete(session)
      .where(and(eq(session.id, sessionId), eq(session.userId, userId)));
  }

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    await this.db
      .delete(session)
      .where(and(eq(session.userId, userId), ne(session.id, currentSessionId)));
  }

  async getNotificationPrefs(userId: string): Promise<NotificationPrefs> {
    const [row] = await this.db
      .select()
      .from(notificationPrefs)
      .where(eq(notificationPrefs.userId, userId));
    return {
      securityAlerts: row?.securityAlerts ?? true,
      recordUpdates: row?.recordUpdates ?? true,
      roleChanges: row?.roleChanges ?? true,
      systemDigest: row?.systemDigest ?? false,
    };
  }

  async updateNotificationPrefs(
    userId: string,
    input: UpdateNotificationPrefsInput,
  ): Promise<NotificationPrefs> {
    const cur = await this.getNotificationPrefs(userId);
    const next = { ...cur, ...input };
    await this.db
      .insert(notificationPrefs)
      .values({ userId, ...next })
      .onConflictDoUpdate({
        target: notificationPrefs.userId,
        set: { ...next, updatedAt: new Date() },
      });
    return next;
  }
}

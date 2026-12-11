import {
  err,
  type NotificationPrefs,
  ok,
  type Result,
  type UpdateNotificationPrefsInput,
  type UpdateProfileInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import {
  account,
  notificationPrefs,
  session,
  user as userTable,
} from "@strut/db/schema";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import type { DomainError } from "../../../lib/domain-error";
import { systemDbRead } from "../../../lib/tenant-write";
import type { ProfileRepository } from "../domain/profile.port";

const DEFAULT_PREFS: NotificationPrefs = {
  securityAlerts: true,
  recordUpdates: true,
  roleChanges: true,
  systemDigest: false,
};

export class DrizzleProfileRepository implements ProfileRepository {
  constructor(private readonly db: StrutDb) {}

  async updateProfile(
    userId: string,
    body: UpdateProfileInput,
  ): Promise<Result<{ id: string; name: string; email: string }, DomainError>> {
    const res = await systemDbRead(this.db, async (tx) => {
      const [u] = await tx
        .update(userTable)
        .set({
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.department !== undefined
            ? { department: body.department }
            : {}),
          ...(body.jobTitle !== undefined ? { jobTitle: body.jobTitle } : {}),
          updatedAt: new Date(),
        })
        .where(eq(userTable.id, userId))
        .returning({
          id: userTable.id,
          name: userTable.name,
          email: userTable.email,
        });
      return u ?? null;
    });
    if (!res.ok) return res;
    if (!res.data) {
      return err({ type: "NOT_FOUND", message: "User not found" });
    }
    return ok(res.data);
  }

  async changePassword(
    userId: string,
    current: string,
    next: string,
    currentSessionId?: string,
  ): Promise<Result<void, DomainError>> {
    const accRes = await systemDbRead(this.db, async (tx) => {
      const [acc] = await tx
        .select({ id: account.id, password: account.password })
        .from(account)
        .where(
          and(eq(account.userId, userId), eq(account.providerId, "credential")),
        );
      return acc ?? null;
    });
    if (!accRes.ok) return accRes;
    const acc = accRes.data;
    if (
      !(acc?.password && (await Bun.password.verify(current, acc.password)))
    ) {
      return err({
        type: "UNAUTHORIZED",
        message: "Current password is incorrect",
      });
    }
    const hash = await Bun.password.hash(next, {
      algorithm: "bcrypt",
      cost: 10,
    });
    const updRes = await systemDbRead(this.db, async (tx) => {
      await tx
        .update(account)
        .set({ password: hash, updatedAt: new Date() })
        .where(eq(account.id, acc.id));
    });
    if (!updRes.ok) return updRes;
    if (currentSessionId) {
      return this.revokeOtherSessions(userId, currentSessionId);
    }
    return ok(undefined);
  }

  async listSessions(userId: string, currentSessionId: string) {
    return systemDbRead(this.db, async (tx) => {
      const rows = await tx
        .select({
          id: session.id,
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          expiresAt: session.expiresAt,
          createdAt: session.createdAt,
        })
        .from(session)
        .where(
          and(eq(session.userId, userId), gt(session.expiresAt, new Date())),
        )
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
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    return systemDbRead(this.db, async (tx) => {
      await tx
        .delete(session)
        .where(and(eq(session.id, sessionId), eq(session.userId, userId)));
    });
  }

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    return systemDbRead(this.db, async (tx) => {
      await tx
        .delete(session)
        .where(
          and(eq(session.userId, userId), ne(session.id, currentSessionId)),
        );
    });
  }

  async getNotificationPrefs(userId: string) {
    return systemDbRead(this.db, async (tx) => {
      const [row] = await tx
        .select()
        .from(notificationPrefs)
        .where(eq(notificationPrefs.userId, userId));
      return row
        ? {
            securityAlerts: row.securityAlerts,
            recordUpdates: row.recordUpdates,
            roleChanges: row.roleChanges,
            systemDigest: row.systemDigest,
          }
        : { ...DEFAULT_PREFS };
    });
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
    return systemDbRead(this.db, async (tx) => {
      await tx
        .insert(notificationPrefs)
        .values({ userId, ...next })
        .onConflictDoUpdate({
          target: notificationPrefs.userId,
          set: { ...next, updatedAt: new Date() },
        });
      return next;
    });
  }
}

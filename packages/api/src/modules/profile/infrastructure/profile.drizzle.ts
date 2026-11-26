import type { StrutDb } from "@strut/db";
import { account, session, user as userTable } from "@strut/db/schema";
import { and, eq } from "drizzle-orm";
import { AppError } from "../../../lib/errors";
import type { ProfileRepository } from "./profile.memory";

export class DrizzleProfileRepository implements ProfileRepository {
  constructor(private readonly db: StrutDb) {}

  async updateName(userId: string, name: string) {
    const [u] = await this.db
      .update(userTable)
      .set({ name, updatedAt: new Date() })
      .where(eq(userTable.id, userId))
      .returning({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
      });
    if (!u) throw new AppError("NOT_FOUND", "User not found", 404);
    return u;
  }

  async changePassword(userId: string, current: string, next: string) {
    const [acc] = await this.db
      .select()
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
  }

  async listSessions(userId: string, currentSessionId: string) {
    const rows = await this.db
      .select()
      .from(session)
      .where(eq(session.userId, userId));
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
}

import type {
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
} from "@strut/core";
import type { StrutDb } from "@strut/db";
import { assertWorkspacePasswordPolicy } from "../../../lib/workspace-security-policy";
import type { ProfileRepository } from "../domain/profile.port";

export class ProfileService {
  constructor(
    private readonly repo: ProfileRepository,
    private readonly db: StrutDb,
  ) {}

  updateProfile(userId: string, body: UpdateProfileInput) {
    return this.repo.updateProfile(userId, body);
  }

  async changePassword(
    workspaceId: string,
    userId: string,
    currentPassword: string,
    newPassword: string,
    sessionId: string,
  ) {
    const policyRes = await assertWorkspacePasswordPolicy(
      this.db,
      workspaceId,
      newPassword,
    );
    if (!policyRes.ok) return policyRes;
    return this.repo.changePassword(
      userId,
      currentPassword,
      newPassword,
      sessionId,
    );
  }

  listSessions(userId: string, sessionId: string) {
    return this.repo.listSessions(userId, sessionId);
  }

  revokeSession(userId: string, sessionId: string) {
    return this.repo.revokeSession(userId, sessionId);
  }

  revokeOtherSessions(userId: string, sessionId: string) {
    return this.repo.revokeOtherSessions(userId, sessionId);
  }

  getNotificationPrefs(userId: string) {
    return this.repo.getNotificationPrefs(userId);
  }

  updateNotificationPrefs(userId: string, input: UpdateNotificationPrefsInput) {
    return this.repo.updateNotificationPrefs(userId, input);
  }
}

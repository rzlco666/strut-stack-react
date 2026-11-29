import type {
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
} from "@strut/core";
import type { ProfileRepository } from "../domain/profile.port";

export class ProfileService {
  constructor(private readonly repo: ProfileRepository) {}

  updateProfile(userId: string, body: UpdateProfileInput) {
    return this.repo.updateName(userId, body.name, {
      department: body.department,
      jobTitle: body.jobTitle,
    });
  }

  changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    sessionId: string,
  ) {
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

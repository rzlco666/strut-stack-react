import type {
  ActiveSessionDto,
  NotificationPrefs,
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
} from "@strut/core";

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

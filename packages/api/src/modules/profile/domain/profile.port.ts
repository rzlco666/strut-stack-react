import type {
  ActiveSessionDto,
  NotificationPrefs,
  Result,
  UpdateNotificationPrefsInput,
  UpdateProfileInput,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";

export interface ProfileRepository {
  updateName(
    userId: string,
    name: string,
    extra?: Pick<UpdateProfileInput, "department" | "jobTitle">,
  ): Promise<Result<{ id: string; name: string; email: string }, DomainError>>;
  changePassword(
    userId: string,
    current: string,
    next: string,
    currentSessionId?: string,
  ): Promise<Result<void, DomainError>>;
  listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<Result<ActiveSessionDto[], DomainError>>;
  revokeSession(
    userId: string,
    sessionId: string,
  ): Promise<Result<void, DomainError>>;
  revokeOtherSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<Result<void, DomainError>>;
  getNotificationPrefs(
    userId: string,
  ): Promise<Result<NotificationPrefs, DomainError>>;
  updateNotificationPrefs(
    userId: string,
    input: UpdateNotificationPrefsInput,
  ): Promise<Result<NotificationPrefs, DomainError>>;
}

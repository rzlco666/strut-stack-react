import type {
  NavigationBundle,
  PersonalNavOverride,
  Result,
  WorkspaceNavConfig,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface NavigationRepository {
  getBundle(
    workspaceId: string,
    userId: string,
  ): Promise<Result<NavigationBundle, DbError>>;
  saveWorkspace(
    workspaceId: string,
    userId: string,
    config: WorkspaceNavConfig,
  ): Promise<Result<WorkspaceNavConfig, DbError>>;
  resetWorkspace(workspaceId: string): Promise<Result<void, DbError>>;
  savePersonal(
    workspaceId: string,
    userId: string,
    override: PersonalNavOverride,
  ): Promise<Result<PersonalNavOverride, DbError>>;
  resetPersonal(
    workspaceId: string,
    userId: string,
  ): Promise<Result<void, DbError>>;
}

import type {
  CreateWorkspaceInput,
  Result,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface WorkspacesRepository {
  list(workspaceIds?: string[]): Promise<Result<WorkspaceItem[], DbError>>;
  findById(id: string): Promise<Result<WorkspaceItem | null, DbError>>;
  create(
    input: CreateWorkspaceInput,
    creatorUserId: string,
  ): Promise<Result<WorkspaceItem, DbError>>;
  update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DbError>>;
  switchActiveSession(
    sessionId: string,
    workspaceId: string,
  ): Promise<Result<void, DbError>>;
  bumpAuthzVersion(workspaceId: string): Promise<Result<void, DbError>>;
}

import type {
  CreateWorkspaceInput,
  Result,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";
import type { DomainError } from "../../../lib/domain-error";

export interface WorkspacesRepository {
  list(): Promise<Result<WorkspaceItem[], DomainError>>;
  create(
    input: CreateWorkspaceInput,
  ): Promise<Result<WorkspaceItem, DomainError>>;
  update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<Result<WorkspaceItem | null, DomainError>>;
}

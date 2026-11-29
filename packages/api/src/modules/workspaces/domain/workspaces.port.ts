import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceItem,
} from "@strut/core";

export interface WorkspacesRepository {
  list(): Promise<WorkspaceItem[]>;
  create(input: CreateWorkspaceInput): Promise<WorkspaceItem>;
  update(
    id: string,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceItem | null>;
}

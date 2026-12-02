import type {
  ApprovalItem,
  CreateApprovalInput,
  DecideApprovalInput,
  Result,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface ApprovalsRepository {
  list(
    workspaceId: string,
    filters: { status?: string },
  ): Promise<Result<ApprovalItem[], DbError>>;
  findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<ApprovalItem | null, DbError>>;
  create(
    workspaceId: string,
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>>;
  decide(
    workspaceId: string,
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<Result<ApprovalItem | null, DbError>>;
}

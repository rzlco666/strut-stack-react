import type {
  ApprovalItem,
  CreateApprovalInput,
  DecideApprovalInput,
  Result,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface ApprovalsRepository {
  list(filters: {
    status?: string;
    workspaceId?: string;
  }): Promise<Result<ApprovalItem[], DbError>>;
  findById(id: string): Promise<Result<ApprovalItem | null, DbError>>;
  create(
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<Result<ApprovalItem, DbError>>;
  decide(
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<Result<ApprovalItem | null, DbError>>;
}

import type {
  ApprovalItem,
  ApprovalsListQuery,
  CreateApprovalInput,
  DecideApprovalInput,
  Result,
  UpdateRecordInput,
} from "@strut/core";
import type { DbError, DomainError } from "../../../lib/domain-error";

export type ApprovalDecideError =
  | DbError
  | Extract<DomainError, { type: "CONFLICT" | "NOT_FOUND" }>;

export type ApprovalDecideRecordApply = {
  recordId: string;
  patch: UpdateRecordInput;
};

export interface ApprovalsRepository {
  list(
    workspaceId: string,
    filters: ApprovalsListQuery,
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
    applyRecord?: ApprovalDecideRecordApply,
  ): Promise<Result<ApprovalItem | null, ApprovalDecideError>>;
}

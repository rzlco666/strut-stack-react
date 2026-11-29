import type {
  ApprovalItem,
  CreateApprovalInput,
  DecideApprovalInput,
} from "@strut/core";

export interface ApprovalsRepository {
  list(filters: {
    status?: string;
    workspaceId?: string;
  }): Promise<ApprovalItem[]>;
  findById(id: string): Promise<ApprovalItem | null>;
  create(
    input: CreateApprovalInput,
    requester: { id: string; name: string },
  ): Promise<ApprovalItem>;
  decide(
    id: string,
    input: DecideApprovalInput,
    decidedBy: string,
  ): Promise<ApprovalItem | null>;
}

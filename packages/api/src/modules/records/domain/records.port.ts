import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordComment,
  RecordsListResponse,
  RecordsQuery,
  Result,
  SavedView,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface RecordsRepository {
  list(
    workspaceId: string,
    query: RecordsQuery,
  ): Promise<Result<RecordsListResponse, DbError>>;
  findById(
    workspaceId: string,
    id: string,
  ): Promise<Result<StrutRecord | null, DbError>>;
  countRecords(workspaceId: string): Promise<Result<number, DbError>>;
  getRecordLimit(workspaceId: string): Promise<Result<number, DbError>>;
  create(
    workspaceId: string,
    input: CreateRecordInput,
  ): Promise<Result<StrutRecord, DbError>>;
  update(
    workspaceId: string,
    id: string,
    input: UpdateRecordInput,
  ): Promise<Result<StrutRecord | null, DbError>>;
  bulk(
    workspaceId: string,
    input: BulkRecordActionInput,
  ): Promise<Result<number, DbError>>;
  importMany(
    workspaceId: string,
    items: CreateRecordInput[],
  ): Promise<Result<number, DbError>>;
  listComments(
    workspaceId: string,
    recordId: string,
  ): Promise<Result<RecordComment[], DbError>>;
  addComment(
    workspaceId: string,
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ): Promise<Result<RecordComment, DbError>>;
  listViews(
    workspaceId: string,
    userId: string,
  ): Promise<Result<SavedView[], DbError>>;
  createView(
    workspaceId: string,
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ): Promise<Result<SavedView, DbError>>;
  deleteView(
    workspaceId: string,
    userId: string,
    viewId: string,
  ): Promise<Result<boolean, DbError>>;
}

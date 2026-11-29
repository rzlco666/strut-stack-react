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
  list(query: RecordsQuery): Promise<Result<RecordsListResponse, DbError>>;
  findById(id: string): Promise<Result<StrutRecord | null, DbError>>;
  create(input: CreateRecordInput): Promise<Result<StrutRecord, DbError>>;
  update(
    id: string,
    input: UpdateRecordInput,
  ): Promise<Result<StrutRecord | null, DbError>>;
  bulk(input: BulkRecordActionInput): Promise<Result<number, DbError>>;
  importMany(items: CreateRecordInput[]): Promise<Result<number, DbError>>;
  listComments(recordId: string): Promise<Result<RecordComment[], DbError>>;
  addComment(
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ): Promise<Result<RecordComment, DbError>>;
  listViews(userId: string): Promise<Result<SavedView[], DbError>>;
  createView(
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ): Promise<Result<SavedView, DbError>>;
  deleteView(userId: string, viewId: string): Promise<Result<boolean, DbError>>;
}

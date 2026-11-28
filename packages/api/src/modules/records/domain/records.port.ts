import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordComment,
  RecordsListResponse,
  RecordsQuery,
  SavedView,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";

export interface RecordsRepository {
  list(query: RecordsQuery): Promise<RecordsListResponse>;
  findById(id: string): Promise<StrutRecord | null>;
  create(input: CreateRecordInput): Promise<StrutRecord>;
  update(id: string, input: UpdateRecordInput): Promise<StrutRecord | null>;
  bulk(input: BulkRecordActionInput): Promise<number>;
  importMany(items: CreateRecordInput[]): Promise<number>;
  listComments(recordId: string): Promise<RecordComment[]>;
  addComment(
    recordId: string,
    authorId: string,
    authorName: string,
    body: string,
  ): Promise<RecordComment>;
  listViews(userId: string): Promise<SavedView[]>;
  createView(
    userId: string,
    name: string,
    filters: Record<string, unknown>,
  ): Promise<SavedView>;
  deleteView(userId: string, viewId: string): Promise<boolean>;
}

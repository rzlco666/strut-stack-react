import type {
  BulkRecordActionInput,
  CreateRecordInput,
  RecordsListResponse,
  RecordsQuery,
  StrutRecord,
  UpdateRecordInput,
} from "@strut/core";

export interface RecordsRepository {
  list(query: RecordsQuery): Promise<RecordsListResponse>;
  create(input: CreateRecordInput): Promise<StrutRecord>;
  update(id: string, input: UpdateRecordInput): Promise<StrutRecord | null>;
  bulk(input: BulkRecordActionInput): Promise<number>;
}

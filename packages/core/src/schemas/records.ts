import { z } from "zod";
import {
  csvEnumQuery,
  listPageQuery,
  optionalIsoDateQuery,
  optionalSearchQuery,
  partialWithAtLeastOneField,
  recordsPageSizeQuery,
  refineIsoDateRange,
  scopedIdSchema,
  sortQuery,
} from "./query-coercion";

export const RECORD_STATUSES = ["draft", "active", "archived"] as const;
export const RECORD_PRIORITIES = ["low", "medium", "high", "critical"] as const;
export const RECORD_CATEGORIES = [
  "operations",
  "engineering",
  "finance",
  "security",
] as const;

export const RecordStatusSchema = z.enum(RECORD_STATUSES);
export const RecordPrioritySchema = z.enum(RECORD_PRIORITIES);
export const RecordCategorySchema = z.enum(RECORD_CATEGORIES);

const SORT_ALLOWLIST = new Set([
  "code.asc",
  "code.desc",
  "title.asc",
  "title.desc",
  "status.asc",
  "status.desc",
  "priority.asc",
  "priority.desc",
  "category.asc",
  "category.desc",
  "amountCents.asc",
  "amountCents.desc",
  "createdAt.asc",
  "createdAt.desc",
]);

export const RecordsQuerySchema = z
  .object({
    page: listPageQuery,
    pageSize: recordsPageSizeQuery,
    search: optionalSearchQuery,
    sort: sortQuery(SORT_ALLOWLIST),
    status: csvEnumQuery(RECORD_STATUSES),
    priority: csvEnumQuery(RECORD_PRIORITIES),
    category: csvEnumQuery(RECORD_CATEGORIES),
    dateFrom: optionalIsoDateQuery,
    dateTo: optionalIsoDateQuery,
  })
  .superRefine(refineIsoDateRange);

export type RecordsQuery = z.infer<typeof RecordsQuerySchema>;

export const StrutRecordSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  code: z.string(),
  title: z.string(),
  status: RecordStatusSchema,
  priority: RecordPrioritySchema,
  category: RecordCategorySchema,
  amountCents: z.number().int(),
  ownerName: z.string(),
  department: z.string().default("General"),
  tags: z.array(z.string()).default([]),
  dueDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type StrutRecord = z.infer<typeof StrutRecordSchema>;

const RecordMutableFieldsSchema = z.object({
  title: z.string().trim().min(2).max(160),
  status: RecordStatusSchema,
  priority: RecordPrioritySchema,
  category: RecordCategorySchema,
  amountCents: z.number().int().min(0).max(1_000_000_000),
  ownerName: z.string().trim().min(2).max(100),
  department: z.string().trim().min(1).max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const CreateRecordInputSchema = RecordMutableFieldsSchema.extend({
  status: RecordStatusSchema.default("draft"),
  priority: RecordPrioritySchema.default("medium"),
  category: RecordCategorySchema.default("operations"),
});

export type CreateRecordInput = z.infer<typeof CreateRecordInputSchema>;

export const UpdateRecordInputSchema = partialWithAtLeastOneField(
  RecordMutableFieldsSchema,
);
export type UpdateRecordInput = z.infer<typeof UpdateRecordInputSchema>;

export const RecordCommentSchema = z.object({
  id: z.string(),
  recordId: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  body: z.string(),
  createdAt: z.string(),
});
export type RecordComment = z.infer<typeof RecordCommentSchema>;

export const CreateCommentInputSchema = z.object({
  body: z.string().trim().min(1).max(1000),
});
export type CreateCommentInput = z.infer<typeof CreateCommentInputSchema>;

export const SavedViewSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  resource: z.string(),
  filters: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type SavedView = z.infer<typeof SavedViewSchema>;

export const CreateSavedViewInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  resource: z.string().default("records"),
  filters: z.record(z.string(), z.unknown()).default({}),
});
export type CreateSavedViewInput = z.infer<typeof CreateSavedViewInputSchema>;

export const ImportRecordsInputSchema = z.object({
  items: z.array(CreateRecordInputSchema).min(1).max(50),
});
export type ImportRecordsInput = z.infer<typeof ImportRecordsInputSchema>;

const bulkRecordIds = z.array(scopedIdSchema).min(1).max(100);

export const BulkRecordActionInputSchema = z.discriminatedUnion("action", [
  z.object({ ids: bulkRecordIds, action: z.literal("archive") }),
  z.object({ ids: bulkRecordIds, action: z.literal("delete") }),
  z.object({
    ids: bulkRecordIds,
    action: z.literal("setStatus"),
    status: RecordStatusSchema,
  }),
]);

export type BulkRecordActionInput = z.infer<typeof BulkRecordActionInputSchema>;

export interface RecordsListResponse {
  items: StrutRecord[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  facets: {
    status: Record<string, number>;
    priority: Record<string, number>;
    category: Record<string, number>;
  };
  summary: {
    totalAmountCents: number;
    activeCount: number;
  };
}

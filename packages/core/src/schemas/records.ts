import { z } from "zod";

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

function parseCsvEnum<T extends readonly string[]>(allowed: T) {
  const allowedSet = new Set<string>(allowed);
  return z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const parts = (Array.isArray(val) ? val : val.split(","))
        .map((s) => s.trim())
        .filter((s) => allowedSet.has(s));
      return parts.length > 0 ? (parts as T[number][]) : undefined;
    })
    .catch(undefined);
}

function parseSort(raw: string | undefined): string[] {
  if (!raw) return ["createdAt.desc"];
  const valid = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => SORT_ALLOWLIST.has(s));
  return valid.length > 0 ? valid : ["createdAt.desc"];
}

export const RecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((n) => n === 10 || n === 15 || n === 25 || n === 50)
    .catch(15)
    .default(15),
  search: z.string().trim().max(120).optional().catch(undefined),
  sort: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => parseSort(Array.isArray(v) ? v.join(",") : v))
    .catch(["createdAt.desc"]),
  status: parseCsvEnum(RECORD_STATUSES),
  priority: parseCsvEnum(RECORD_PRIORITIES),
  category: parseCsvEnum(RECORD_CATEGORIES),
  workspaceId: z.string().optional().catch(undefined),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
});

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

export const CreateRecordInputSchema = z.object({
  workspaceId: z.string().optional(),
  title: z.string().trim().min(2).max(160),
  status: RecordStatusSchema.default("draft"),
  priority: RecordPrioritySchema.default("medium"),
  category: RecordCategorySchema.default("operations"),
  amountCents: z.number().int().min(0).max(1_000_000_000),
  ownerName: z.string().trim().min(2).max(100),
  department: z.string().trim().min(1).max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  dueDate: z.string().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type CreateRecordInput = z.infer<typeof CreateRecordInputSchema>;

export const UpdateRecordInputSchema = CreateRecordInputSchema.omit({
  workspaceId: true,
}).partial();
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

export const BulkRecordActionInputSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  action: z.enum(["archive", "delete", "setStatus"]),
  status: RecordStatusSchema.optional(),
});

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

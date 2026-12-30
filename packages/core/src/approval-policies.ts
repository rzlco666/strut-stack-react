import { z } from "zod";

export const APPROVAL_DECISION_KINDS = [
  "approved",
  "rejected",
  "changes_requested",
] as const;

export type ApprovalDecisionKind = (typeof APPROVAL_DECISION_KINDS)[number];

export const DEFAULT_APPROVAL_DECISION_MIN_NOTE_LENGTH = 3;

export const ApprovalDecisionPolicySchema = z
  .object({
    requireNoteOn: z
      .array(z.enum(APPROVAL_DECISION_KINDS))
      .readonly()
      .optional(),
    noteMinLength: z.number().int().min(3).max(2000).optional(),
  })
  .strict();

export const ApprovalDecisionPoliciesSchema = z
  .record(z.string().min(1), ApprovalDecisionPolicySchema)
  .superRefine((val, ctx) => {
    if (Object.hasOwn(val, "__proto__")) {
      ctx.addIssue({
        code: "custom",
        path: ["__proto__"],
        message: 'Forbidden policy resource key "__proto__"',
      });
    }
  });

function assertNoProtoKey(value: unknown): void {
  if (value && typeof value === "object" && Object.hasOwn(value, "__proto__")) {
    throw new Error('Forbidden policy resource key "__proto__"');
  }
}

export interface ApprovalDecisionPolicy {
  requireNoteOn?: readonly ApprovalDecisionKind[];
  noteMinLength?: number;
}

/** Resource keys are case-sensitive (e.g. `"Records"` does not match `"records"`). */
export type ApprovalDecisionPolicies = Readonly<
  Record<string, ApprovalDecisionPolicy>
>;

export interface ResolvedDecisionPolicy {
  requireNoteOn: readonly ApprovalDecisionKind[];
  noteMinLength: number;
  hasRequiredDecision: boolean;
  isNoteValid: boolean;
  isDecisionBlocked: (decision: ApprovalDecisionKind) => boolean;
}

export function resolveApprovalDecisionPolicy(
  policy: ApprovalDecisionPolicy | undefined,
  decisionNote: string | undefined,
): ResolvedDecisionPolicy {
  const requireNoteOn = policy?.requireNoteOn ?? [];
  const noteMinLength = Math.max(
    DEFAULT_APPROVAL_DECISION_MIN_NOTE_LENGTH,
    policy?.noteMinLength ?? DEFAULT_APPROVAL_DECISION_MIN_NOTE_LENGTH,
  );
  const trimmedLength = (decisionNote ?? "").trim().length;
  const hasRequiredDecision = requireNoteOn.length > 0;
  const isNoteValid = !hasRequiredDecision || trimmedLength >= noteMinLength;
  return {
    requireNoteOn,
    noteMinLength,
    hasRequiredDecision,
    isNoteValid,
    isDecisionBlocked: (decision) =>
      requireNoteOn.includes(decision) && trimmedLength < noteMinLength,
  };
}

export function validateApprovalDecisionNote(
  policies: ApprovalDecisionPolicies | undefined,
  targetResource: string,
  decision: ApprovalDecisionKind,
  decisionNote: string | undefined,
):
  | { valid: true; trimmedNote: string | undefined }
  | { valid: false; minLength: number; message: string } {
  const trimmed = decisionNote?.trim();
  const policy =
    policies && Object.hasOwn(policies, targetResource)
      ? policies[targetResource]
      : undefined;
  if (!policy) {
    return { valid: true, trimmedNote: trimmed };
  }
  const resolved = resolveApprovalDecisionPolicy(policy, trimmed);
  if (resolved.isDecisionBlocked(decision)) {
    return {
      valid: false,
      minLength: resolved.noteMinLength,
      message: `Decision note must be at least ${resolved.noteMinLength} characters for ${decision} on ${targetResource}`,
    };
  }
  return { valid: true, trimmedNote: trimmed };
}

export const DEFAULT_APPROVAL_DECISION_POLICIES: ApprovalDecisionPolicies = {};

function buildNullProtoPolicyMap(
  parsed: Record<string, z.infer<typeof ApprovalDecisionPolicySchema>>,
): ApprovalDecisionPolicies {
  const out: Record<string, ApprovalDecisionPolicy> = Object.create(null);
  for (const [key, value] of Object.entries(parsed)) {
    const entry: ApprovalDecisionPolicy = {};
    if (value.requireNoteOn !== undefined) {
      entry.requireNoteOn = value.requireNoteOn;
    }
    if (value.noteMinLength !== undefined) {
      entry.noteMinLength = value.noteMinLength;
    }
    out[key] = entry;
  }
  return out;
}

/** Parses and copies into a null-prototype map. Resource keys are case-sensitive. */
export function parseApprovalDecisionPolicies(
  policies: ApprovalDecisionPolicies | undefined,
): ApprovalDecisionPolicies {
  if (!policies) return DEFAULT_APPROVAL_DECISION_POLICIES;
  assertNoProtoKey(policies);
  const parsed = ApprovalDecisionPoliciesSchema.parse(policies);
  return buildNullProtoPolicyMap(parsed);
}

/** Parses `APPROVAL_DECISION_POLICIES` JSON into a null-prototype map. Resource keys are case-sensitive. */
export function parseApprovalDecisionPoliciesEnv(
  raw: string | undefined,
): ApprovalDecisionPolicies {
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_APPROVAL_DECISION_POLICIES;
  }
  const decoded: unknown = JSON.parse(raw);
  assertNoProtoKey(decoded);
  const parsed = ApprovalDecisionPoliciesSchema.parse(decoded);
  return buildNullProtoPolicyMap(parsed);
}

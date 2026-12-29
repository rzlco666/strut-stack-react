import { describe, expect, test } from "bun:test";
import { resolveApprovalDecisionPolicy } from "../pages/ApprovalsPage";

describe("approvalDecisionPolicies (A5 policy enforcement)", () => {
  test("A5: default behavior without policy keeps all decisions enabled", () => {
    const resolved = resolveApprovalDecisionPolicy(undefined, "");
    expect(resolved.hasRequiredDecision).toBe(false);
    expect(resolved.isNoteValid).toBe(true);
    expect(resolved.isDecisionBlocked("approved")).toBe(false);
    expect(resolved.isDecisionBlocked("changes_requested")).toBe(false);
    expect(resolved.isDecisionBlocked("rejected")).toBe(false);
  });

  test("A5: guards only configured decisions until trimmed note meets noteMinLength", () => {
    const policy = {
      requireNoteOn: ["rejected"] as const,
      noteMinLength: 3,
    };

    const empty = resolveApprovalDecisionPolicy(policy, "");
    expect(empty.hasRequiredDecision).toBe(true);
    expect(empty.isNoteValid).toBe(false);
    expect(empty.isDecisionBlocked("rejected")).toBe(true);
    expect(empty.isDecisionBlocked("approved")).toBe(false);
    expect(empty.isDecisionBlocked("changes_requested")).toBe(false);

    const tooShort = resolveApprovalDecisionPolicy(policy, "  ab ");
    expect(tooShort.isNoteValid).toBe(false);
    expect(tooShort.isDecisionBlocked("rejected")).toBe(true);

    const valid = resolveApprovalDecisionPolicy(policy, "  abc ");
    expect(valid.isNoteValid).toBe(true);
    expect(valid.isDecisionBlocked("rejected")).toBe(false);
  });
});

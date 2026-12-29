import { describe, expect, test } from "bun:test";
import { en } from "@strut/core";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ApprovalInspector,
  mergeApprovalDecisionPolicies,
  resolveApprovalDecisionPolicy,
} from "../pages/ApprovalsPage";
import { type AdminAppBindings, AdminAppProvider } from "../runtime";

const NullNavigationStudio = () => null;

function makeMockBindings(): AdminAppBindings {
  return {
    hooks: {} as AdminAppBindings["hooks"],
    useHasPermission: () => true,
    useT: () => ({
      t: (key) => en[key],
      locale: "en",
      formatDate: (v) => String(v),
      formatCurrencyUSD: (v) => `$${v}`,
    }),
    resolveErrorMessage: () => "Error",
    forbiddenRedirectPath: "/dashboard",
    recordsListPath: "/dashboard/data",
    setClientWorkspaceId: () => {},
    useRolePreview: () => ({ previewRole: null, setPreviewRole: () => {} }),
    usePreferences: () => ({
      theme: "light",
      setTheme: () => {},
      accent: "blue",
      setAccent: () => {},
      locale: "en",
      setLocale: () => {},
      glass: "subtle",
      setGlass: () => {},
    }),
    NavigationStudio: NullNavigationStudio,
  };
}

describe("ApprovalInspector accessible label (A3)", () => {
  test("renders a visible label bound via htmlFor/id to the decision note textarea", () => {
    const html = renderToStaticMarkup(
      <AdminAppProvider value={makeMockBindings()}>
        <ApprovalInspector
          item={{
            id: "apr_1",
            workspaceId: "ws_1",
            code: "APR-1",
            title: "Review admission",
            type: "admission.review",
            status: "pending",
            priority: "medium",
            targetResource: "admissions",
            targetId: "adm_1",
            requesterId: "user_1",
            requesterName: "Requester",
            assigneeRoleId: "role_1",
            decisionNote: null,
            decidedBy: null,
            decidedAt: null,
            slaDueAt: null,
            payloadBefore: null,
            payloadAfter: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          }}
          canDecide={true}
          decisionNote=""
          setDecisionNote={() => {}}
          pending={false}
          onDecide={() => {}}
        />
      </AdminAppProvider>,
    );

    const labelMatch = html.match(
      /<label[^>]*for="([^"]+)"[^>]*>Decision note/,
    );
    expect(labelMatch).not.toBeNull();
    const noteId = labelMatch?.[1] ?? "";
    expect(noteId.length).toBeGreaterThan(0);
    expect(html).toMatch(new RegExp(`<textarea[^>]*\\bid="${noteId}"`));
  });
});

describe("approvalDecisionPolicies (A5)", () => {
  test("default behavior without policy keeps all decisions enabled", () => {
    const resolved = resolveApprovalDecisionPolicy(undefined, "");
    expect(resolved.hasRequiredDecision).toBe(false);
    expect(resolved.isNoteValid).toBe(true);
    expect(resolved.isDecisionBlocked("approved")).toBe(false);
    expect(resolved.isDecisionBlocked("changes_requested")).toBe(false);
    expect(resolved.isDecisionBlocked("rejected")).toBe(false);
  });

  test("guards only configured decisions until trimmed note meets noteMinLength", () => {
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

  test("mergeApprovalDecisionPolicies keeps server requirement when local prop is weaker", () => {
    const merged = mergeApprovalDecisionPolicies(
      { admissions: { requireNoteOn: ["rejected"], noteMinLength: 5 } },
      {
        admissions: { requireNoteOn: ["changes_requested"], noteMinLength: 3 },
      },
    );
    expect(merged.admissions?.noteMinLength).toBe(5);
    expect(merged.admissions?.requireNoteOn).toContain("rejected");
    expect(merged.admissions?.requireNoteOn).toContain("changes_requested");
  });
});

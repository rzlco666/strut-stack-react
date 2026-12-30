import {
  type ApprovalDecisionKind,
  type ApprovalDecisionPolicies,
  ApprovalDecisionPoliciesSchema,
  type ApprovalItem,
  type ResolvedDecisionPolicy,
  resolveApprovalDecisionPolicy,
} from "@strut/core";
import {
  Button,
  Card,
  FormField,
  Input,
  StatusPill,
  Tabs,
  Textarea,
  useToast,
} from "@strut/ui-web";
import { Dialog } from "@strut/ui-web/overlays";
import {
  DiffViewer,
  InspectorSection,
  PageHeader,
  PropertyList,
  SplitWorkspace,
} from "@strut/ui-web/showcase";
import { type FormEvent, useEffect, useId, useState } from "react";
import { requireReadPermission, useAdminPageShell } from "../runtime";

export { type ResolvedDecisionPolicy, resolveApprovalDecisionPolicy };

function mergePolicyEntry(
  local: {
    requireNoteOn?: readonly ApprovalDecisionKind[];
    noteMinLength?: number;
  },
  srv: {
    requireNoteOn?: readonly ApprovalDecisionKind[];
    noteMinLength?: number;
  },
) {
  const kinds = new Set<ApprovalDecisionKind>([
    ...(local.requireNoteOn ?? []),
    ...(srv.requireNoteOn ?? []),
  ]);
  const minLen = Math.max(local.noteMinLength ?? 0, srv.noteMinLength ?? 0);
  return {
    ...(kinds.size > 0 ? { requireNoteOn: [...kinds] } : {}),
    ...(minLen > 0 ? { noteMinLength: minLen } : {}),
  };
}

export function mergeApprovalDecisionPolicies(
  serverPolicies: ApprovalDecisionPolicies | undefined,
  propPolicies: ApprovalDecisionPolicies | undefined,
): ApprovalDecisionPolicies {
  if (!serverPolicies) return propPolicies ?? {};
  if (!propPolicies) return serverPolicies;
  const merged: Record<
    string,
    { requireNoteOn?: readonly ApprovalDecisionKind[]; noteMinLength?: number }
  > = { ...propPolicies };
  for (const [resource, srv] of Object.entries(serverPolicies)) {
    const local = merged[resource];
    merged[resource] = local ? mergePolicyEntry(local, srv) : srv;
  }
  return merged;
}

function decisionButtonLabel(
  decision: ApprovalDecisionKind,
  t: ReturnType<typeof useAdminPageShell>["t"],
): string {
  if (decision === "approved") return t("approvals.approve");
  if (decision === "changes_requested") return t("approvals.requestChanges");
  return t("approvals.reject");
}

function DecisionActions({
  policy,
  pending,
  blockedId,
  blockedHint,
  onDecide,
}: {
  policy: ResolvedDecisionPolicy;
  pending: boolean;
  blockedId: string;
  blockedHint: string;
  onDecide: (d: ApprovalDecisionKind) => void;
}) {
  const { t } = useAdminPageShell();
  const configs: readonly {
    kind: ApprovalDecisionKind;
    variant: "primary" | "secondary" | "destructive";
  }[] = [
    { kind: "approved", variant: "primary" },
    { kind: "changes_requested", variant: "secondary" },
    { kind: "rejected", variant: "destructive" },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {configs.map(({ kind, variant }) => {
        const blocked = policy.isDecisionBlocked(kind);
        return (
          <Button
            key={kind}
            size="sm"
            variant={variant}
            disabled={pending || blocked}
            title={blocked ? blockedHint : undefined}
            aria-describedby={blocked ? blockedId : undefined}
            onClick={() => onDecide(kind)}
          >
            {decisionButtonLabel(kind, t)}
          </Button>
        );
      })}
    </div>
  );
}

function ApprovalDecisionSection({
  targetResource,
  decisionNote,
  setDecisionNote,
  pending,
  onDecide,
  serverPolicies,
}: {
  targetResource: string;
  decisionNote: string;
  setDecisionNote: (v: string) => void;
  pending: boolean;
  onDecide: (d: ApprovalDecisionKind) => void;
  serverPolicies?: ApprovalDecisionPolicies;
}) {
  const { t, approvalDecisionPolicies } = useAdminPageShell();
  const effectivePolicies = mergeApprovalDecisionPolicies(
    serverPolicies,
    approvalDecisionPolicies,
  );
  const noteId = useId();
  const helperId = `${noteId}-helper`;
  const blockedId = `${noteId}-blocked`;
  const policy = resolveApprovalDecisionPolicy(
    effectivePolicies[targetResource],
    decisionNote,
  );
  const decisionLabels = policy.requireNoteOn
    .map((d) => decisionButtonLabel(d, t))
    .join(", ");
  const helperText = policy.hasRequiredDecision
    ? t("approvals.decisionNoteHelperRequired", {
        decisions: decisionLabels,
        min: policy.noteMinLength,
      })
    : t("approvals.decisionNoteHelperOptional");
  const blockedHint = t("approvals.decisionBlockedHint", {
    min: policy.noteMinLength,
  });

  return (
    <InspectorSection title={t("approvals.sectionDecision")}>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <label
            htmlFor={noteId}
            className="block text-meta font-medium text-text-secondary"
          >
            {t("approvals.decisionNoteLabel")}
            {policy.hasRequiredDecision ? (
              <span className="ml-0.5 text-destructive">*</span>
            ) : null}
          </label>
          <Textarea
            id={noteId}
            value={decisionNote}
            onChange={(e) => setDecisionNote(e.target.value)}
            placeholder={
              policy.hasRequiredDecision
                ? t("approvals.decisionNoteRequiredPlaceholder")
                : t("approvals.decisionNotePlaceholder")
            }
            aria-describedby={helperId}
            aria-required={policy.hasRequiredDecision || undefined}
            rows={3}
          />
          <p id={helperId} className="text-meta text-text-muted">
            {helperText}
          </p>
        </div>
        {!policy.isNoteValid ? (
          <p id={blockedId} className="sr-only">
            {blockedHint}
          </p>
        ) : null}
        <DecisionActions
          policy={policy}
          pending={pending}
          blockedId={blockedId}
          blockedHint={blockedHint}
          onDecide={onDecide}
        />
      </div>
    </InspectorSection>
  );
}

export function ApprovalInspector({
  item,
  canDecide,
  decisionNote,
  setDecisionNote,
  pending,
  onDecide,
  serverPolicies,
}: {
  item: ApprovalItem;
  canDecide: boolean;
  decisionNote: string;
  setDecisionNote: (v: string) => void;
  pending: boolean;
  onDecide: (d: ApprovalDecisionKind) => void;
  serverPolicies?: ApprovalDecisionPolicies;
}) {
  const { t, formatDate } = useAdminPageShell();

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <StatusPill status={item.status} />
        <StatusPill status={item.priority} />
      </div>
      <InspectorSection title={t("approvals.sectionDetails")}>
        <PropertyList
          items={[
            { label: t("approvals.fieldRequester"), value: item.requesterName },
            { label: t("approvals.fieldType"), value: item.type, mono: true },
            {
              label: t("approvals.fieldTarget"),
              value: `${item.targetResource}:${item.targetId}`,
              mono: true,
            },
            {
              label: t("approvals.fieldSlaDue"),
              value: item.slaDueAt ? formatDate(item.slaDueAt) : "—",
            },
            {
              label: t("approvals.fieldDecidedBy"),
              value: item.decidedBy ?? "—",
            },
          ]}
        />
      </InspectorSection>
      {item.payloadBefore || item.payloadAfter ? (
        <InspectorSection title={t("approvals.sectionPayloadDiff")}>
          <DiffViewer
            before={item.payloadBefore ?? undefined}
            after={item.payloadAfter ?? undefined}
          />
        </InspectorSection>
      ) : null}
      {canDecide && item.status === "pending" ? (
        <ApprovalDecisionSection
          targetResource={item.targetResource}
          decisionNote={decisionNote}
          setDecisionNote={setDecisionNote}
          pending={pending}
          onDecide={onDecide}
          {...(serverPolicies ? { serverPolicies } : {})}
        />
      ) : item.decisionNote ? (
        <InspectorSection title={t("approvals.sectionDecisionNote")}>
          <p className="rounded-xl bg-surface-secondary/50 p-3 text-xs text-text-secondary">
            {item.decisionNote}
          </p>
        </InspectorSection>
      ) : null}
    </div>
  );
}

function parseServerPoliciesBody(
  body: unknown,
): ApprovalDecisionPolicies | null {
  if (!body || typeof body !== "object" || !("policies" in body)) return null;
  const checked = ApprovalDecisionPoliciesSchema.safeParse(body.policies);
  if (!checked.success) return null;
  const out: Record<string, ApprovalDecisionPolicies[string]> =
    Object.create(null);
  for (const [key, value] of Object.entries(checked.data)) {
    const entry: ApprovalDecisionPolicies[string] = {};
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

export function ApprovalsPage() {
  const { hooks, useHasPermission, resolveErrorMessage, t } =
    useAdminPageShell();
  const { toast } = useToast();
  const canRead = useHasPermission("approvals:read");
  const canCreate = useHasPermission("approvals:create");
  const canDecide = useHasPermission("approvals:decide");

  const [statusTab, setStatusTab] = useState("all");
  const query = hooks.useApprovals(
    statusTab === "all" ? {} : { status: statusTab },
    { enabled: canRead },
  );
  const createMut = hooks.useCreateApproval();
  const decideMut = hooks.useDecideApproval();

  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [decisionNote, setDecisionNote] = useState("");
  const [title, setTitle] = useState("");
  const [targetId, setTargetId] = useState("rec_01");
  const [serverPolicies, setServerPolicies] = useState<
    ApprovalDecisionPolicies | undefined
  >(undefined);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    void fetch("/api/approvals/policies", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: unknown) => {
        if (!active) return;
        const parsed = parseServerPoliciesBody(body);
        if (parsed) setServerPolicies(parsed);
      })
      .catch(() => {
        // Server remains authoritative on fetch failure.
      });
    return () => {
      active = false;
    };
  }, [canRead]);

  const denied = requireReadPermission(canRead);
  if (denied) return denied;

  const items = query.data ?? [];
  const activeItem =
    items.find((a) => a.id === selected?.id) ?? selected ?? items[0] ?? null;

  const handleDecide = (
    decision: "approved" | "rejected" | "changes_requested",
  ) => {
    if (!activeItem) return;
    decideMut.mutate(
      { id: activeItem.id, input: { decision, decisionNote } },
      {
        onSuccess: (updated) => {
          toast({ title: `${updated.code} ${decision}`, tone: "success" });
          setSelected(updated);
          setDecisionNote("");
        },
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
            tone: "destructive",
          }),
      },
    );
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMut.mutate(
      {
        title,
        type: "record.release",
        priority: "medium",
        targetResource: "records",
        targetId,
        slaHours: 24,
      },
      {
        onSuccess: (created) => {
          toast({ title: created.code, tone: "success" });
          setCreateOpen(false);
          setTitle("");
          setSelected(created);
          setInspectorOpen(true);
        },
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
            tone: "destructive",
          }),
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("approvals.title")}
        description={t("approvals.subtitle")}
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              {t("approvals.create")}
            </Button>
          ) : null
        }
      />

      <Tabs
        value={statusTab}
        onChange={setStatusTab}
        items={[
          { value: "all", label: t("common.all") },
          { value: "pending", label: t("approvals.statusPending") },
          { value: "approved", label: t("approvals.statusApproved") },
          {
            value: "changes_requested",
            label: t("approvals.statusChangesRequested"),
          },
          { value: "rejected", label: t("approvals.statusRejected") },
        ]}
      />

      <SplitWorkspace
        inspectorOpen={inspectorOpen && Boolean(activeItem)}
        onInspectorOpenChange={setInspectorOpen}
        inspectorTitle={activeItem?.code ?? t("approvals.title")}
        inspectorDescription={activeItem?.title}
        inspector={
          activeItem ? (
            <ApprovalInspector
              item={activeItem}
              canDecide={canDecide}
              decisionNote={decisionNote}
              setDecisionNote={setDecisionNote}
              pending={decideMut.isPending}
              onDecide={handleDecide}
              {...(serverPolicies ? { serverPolicies } : {})}
            />
          ) : null
        }
      >
        <Card className="overflow-hidden">
          <div className="divide-y divide-border-hairline">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelected(item);
                  setInspectorOpen(true);
                }}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-surface-secondary/50"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-text-muted">
                      {item.code}
                    </span>
                    <span className="truncate text-[13px] font-medium text-text-primary">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    {item.requesterName} · {item.type}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusPill status={item.priority} />
                  <StatusPill status={item.status} />
                </div>
              </button>
            ))}
          </div>
        </Card>
      </SplitWorkspace>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t("approvals.create")}
        description={t("approvals.createDescription")}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="approval-form"
              disabled={createMut.isPending}
            >
              {t("common.save")}
            </Button>
          </>
        }
      >
        <form id="approval-form" onSubmit={handleCreate} className="space-y-4">
          <FormField
            label={t("approvals.fieldTitle")}
            htmlFor="app-title"
            required
          >
            <Input
              id="app-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("approvals.fieldTitlePlaceholder")}
              required
            />
          </FormField>
          <FormField
            label={t("approvals.fieldTargetId")}
            htmlFor="app-target"
            required
          >
            <Input
              id="app-target"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              required
            />
          </FormField>
        </form>
      </Dialog>
    </div>
  );
}

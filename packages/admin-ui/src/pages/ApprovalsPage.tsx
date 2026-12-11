import type { ApprovalItem } from "@strut/core";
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
import { type FormEvent, useState } from "react";
import { requireReadPermission, useAdminPageShell } from "../runtime";

function ApprovalInspector({
  item,
  canDecide,
  decisionNote,
  setDecisionNote,
  pending,
  onDecide,
}: {
  item: ApprovalItem;
  canDecide: boolean;
  decisionNote: string;
  setDecisionNote: (v: string) => void;
  pending: boolean;
  onDecide: (d: "approved" | "rejected" | "changes_requested") => void;
}) {
  const { t, formatDate } = useAdminPageShell();
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <StatusPill status={item.status} />
        <StatusPill status={item.priority} />
      </div>
      <InspectorSection title="Request details">
        <PropertyList
          items={[
            { label: "Requester", value: item.requesterName },
            { label: "Type", value: item.type, mono: true },
            {
              label: "Target",
              value: `${item.targetResource}:${item.targetId}`,
              mono: true,
            },
            {
              label: "SLA due",
              value: item.slaDueAt ? formatDate(item.slaDueAt) : "—",
            },
            { label: "Decided by", value: item.decidedBy ?? "—" },
          ]}
        />
      </InspectorSection>
      {item.payloadBefore || item.payloadAfter ? (
        <InspectorSection title="Payload diff">
          <DiffViewer
            before={item.payloadBefore ?? undefined}
            after={item.payloadAfter ?? undefined}
          />
        </InspectorSection>
      ) : null}
      {canDecide && item.status === "pending" ? (
        <InspectorSection title="Governance decision">
          <div className="space-y-3">
            <Textarea
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="Decision rationale (optional)…"
              rows={3}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={pending}
                onClick={() => onDecide("approved")}
              >
                {t("approvals.approve")}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={pending}
                onClick={() => onDecide("changes_requested")}
              >
                {t("approvals.requestChanges")}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={pending}
                onClick={() => onDecide("rejected")}
              >
                {t("approvals.reject")}
              </Button>
            </div>
          </div>
        </InspectorSection>
      ) : item.decisionNote ? (
        <InspectorSection title="Decision note">
          <p className="rounded-xl bg-surface-secondary/50 p-3 text-xs text-text-secondary">
            {item.decisionNote}
          </p>
        </InspectorSection>
      ) : null}
    </div>
  );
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
          { value: "pending", label: "Pending" },
          { value: "approved", label: "Approved" },
          { value: "changes_requested", label: "Changes requested" },
          { value: "rejected", label: "Rejected" },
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
        description="Submit a governance approval request."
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
          <FormField label="Title" htmlFor="app-title" required>
            <Input
              id="app-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Promote STR-1012 to production"
              required
            />
          </FormField>
          <FormField label="Target ID" htmlFor="app-target" required>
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

import type { ApprovalItem } from "@strut/core";
import {
  Button,
  Card,
  Dialog,
  DiffViewer,
  FormField,
  Input,
  InspectorSection,
  PageHeader,
  PropertyList,
  SplitWorkspace,
  StatusPill,
  Tabs,
  Textarea,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { usePreferences, useT } from "../lib/preferences";

export function ApprovalsPage() {
  const { t, formatDate } = useT();
  const { toast } = useToast();
  const { activeWorkspaceId } = usePreferences();
  const canRead = useHasPermission("approvals:read");
  const canCreate = useHasPermission("approvals:create");
  const canDecide = useHasPermission("approvals:decide");

  const [statusTab, setStatusTab] = useState("all");
  const query = strutHooks.useApprovals(
    {
      status: statusTab,
      workspaceId: activeWorkspaceId,
    },
    { enabled: canRead },
  );
  const createMut = strutHooks.useCreateApproval();
  const decideMut = strutHooks.useDecideApproval();

  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [decisionNote, setDecisionNote] = useState("");
  const [title, setTitle] = useState("");
  const [targetId, setTargetId] = useState("rec_01");

  if (!canRead) return <ForbiddenView />;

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
        workspaceId:
          activeWorkspaceId === "all" ? "ws_core" : activeWorkspaceId,
        title,
        type: "record.release",
        priority: "medium",
        assigneeRoleId: "role_admin",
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
            <div className="space-y-5">
              <div className="flex items-center gap-2">
                <StatusPill status={activeItem.status} />
                <StatusPill status={activeItem.priority} />
              </div>

              <InspectorSection title="Request details">
                <PropertyList
                  items={[
                    { label: "Requester", value: activeItem.requesterName },
                    { label: "Type", value: activeItem.type, mono: true },
                    {
                      label: "Target",
                      value: `${activeItem.targetResource}:${activeItem.targetId}`,
                      mono: true,
                    },
                    {
                      label: "SLA due",
                      value: activeItem.slaDueAt
                        ? formatDate(activeItem.slaDueAt)
                        : "—",
                    },
                    {
                      label: "Decided by",
                      value: activeItem.decidedBy ?? "—",
                    },
                  ]}
                />
              </InspectorSection>

              {activeItem.payloadBefore || activeItem.payloadAfter ? (
                <InspectorSection title="Payload diff">
                  <DiffViewer
                    before={activeItem.payloadBefore ?? undefined}
                    after={activeItem.payloadAfter ?? undefined}
                  />
                </InspectorSection>
              ) : null}

              {canDecide && activeItem.status === "pending" ? (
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
                        disabled={decideMut.isPending}
                        onClick={() => handleDecide("approved")}
                      >
                        {t("approvals.approve")}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={decideMut.isPending}
                        onClick={() => handleDecide("changes_requested")}
                      >
                        {t("approvals.requestChanges")}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={decideMut.isPending}
                        onClick={() => handleDecide("rejected")}
                      >
                        {t("approvals.reject")}
                      </Button>
                    </div>
                  </div>
                </InspectorSection>
              ) : activeItem.decisionNote ? (
                <InspectorSection title="Decision note">
                  <p className="rounded-xl bg-surface-secondary/50 p-3 text-xs text-text-secondary">
                    {activeItem.decisionNote}
                  </p>
                </InspectorSection>
              ) : null}
            </div>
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

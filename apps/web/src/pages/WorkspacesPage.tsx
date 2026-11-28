import type { WorkspaceItem } from "@strut/core";
import {
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  InspectorSection,
  PageHeader,
  ProgressBar,
  PropertyList,
  Select,
  SplitWorkspace,
  StatusPill,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { usePreferences, useT } from "../lib/preferences";

export function WorkspacesPage() {
  const { t } = useT();
  const { toast } = useToast();
  const { activeWorkspaceId, setActiveWorkspaceId } = usePreferences();
  const canRead = useHasPermission("workspaces:read");
  const canManage = useHasPermission("workspaces:manage");

  const query = strutHooks.useWorkspaces({ enabled: canRead });
  const createMut = strutHooks.useCreateWorkspace();

  const [selected, setSelected] = useState<WorkspaceItem | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [domain, setDomain] = useState("");
  const [plan, setPlan] = useState<"starter" | "growth" | "enterprise">(
    "enterprise",
  );

  if (!canRead) return <ForbiddenView />;

  const items = query.data ?? [];
  const activeItem =
    selected ??
    items.find((w) => w.id === activeWorkspaceId) ??
    items[0] ??
    null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    createMut.mutate(
      {
        name,
        slug,
        domain,
        plan,
        region: "us-east-1",
        seatLimit: 50,
        recordLimit: 5000,
        webhookLimit: 20,
      },
      {
        onSuccess: (ws) => {
          toast({ title: t("common.saved"), tone: "success" });
          setCreateOpen(false);
          setName("");
          setSlug("");
          setDomain("");
          setSelected(ws);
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
        title={t("workspaces.title")}
        description={t("workspaces.subtitle")}
        actions={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              {t("workspaces.create")}
            </Button>
          ) : null
        }
      />

      <SplitWorkspace
        inspectorOpen={inspectorOpen && Boolean(activeItem)}
        onInspectorOpenChange={setInspectorOpen}
        inspectorTitle={activeItem?.name ?? t("workspaces.title")}
        inspectorDescription={activeItem?.domain}
        inspector={
          activeItem ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <StatusPill status={activeItem.status} />
                <Button
                  size="sm"
                  variant={
                    activeWorkspaceId === activeItem.id
                      ? "secondary"
                      : "primary"
                  }
                  onClick={() => {
                    setActiveWorkspaceId(activeItem.id);
                    toast({
                      title: `${activeItem.name}`,
                      tone: "success",
                    });
                  }}
                >
                  {t("workspaces.setActive")}
                </Button>
              </div>
              <InspectorSection title="Metadata">
                <PropertyList
                  items={[
                    {
                      label: "ID",
                      value: activeItem.id,
                      mono: true,
                      copyable: true,
                    },
                    { label: "Slug", value: activeItem.slug, mono: true },
                    { label: "Plan", value: activeItem.plan },
                    { label: "Region", value: activeItem.region, mono: true },
                    {
                      label: "Domain verified",
                      value: activeItem.domainVerified ? "Verified" : "Pending",
                    },
                  ]}
                />
              </InspectorSection>
              <InspectorSection title="Resource quotas">
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between text-text-secondary">
                      <span>Seats</span>
                      <span className="tabular-nums">
                        {activeItem.usedSeats} / {activeItem.seatLimit}
                      </span>
                    </div>
                    <ProgressBar
                      value={Math.min(
                        100,
                        Math.round(
                          (activeItem.usedSeats / activeItem.seatLimit) * 100,
                        ),
                      )}
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-text-secondary">
                      <span>Records</span>
                      <span className="tabular-nums">
                        {activeItem.usedRecords} / {activeItem.recordLimit}
                      </span>
                    </div>
                    <ProgressBar
                      value={Math.min(
                        100,
                        Math.round(
                          (activeItem.usedRecords / activeItem.recordLimit) *
                            100,
                        ),
                      )}
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-text-secondary">
                      <span>Webhooks</span>
                      <span className="tabular-nums">
                        {activeItem.usedWebhooks} / {activeItem.webhookLimit}
                      </span>
                    </div>
                    <ProgressBar
                      value={Math.min(
                        100,
                        Math.round(
                          (activeItem.usedWebhooks / activeItem.webhookLimit) *
                            100,
                        ),
                      )}
                    />
                  </div>
                </div>
              </InspectorSection>
            </div>
          ) : null
        }
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((ws) => {
            const isCurrent = activeWorkspaceId === ws.id;
            return (
              <Card
                key={ws.id}
                onClick={() => {
                  setSelected(ws);
                  setInspectorOpen(true);
                }}
                className="cursor-pointer transition-colors hover:border-border-strong"
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[14px] font-semibold text-text-primary">
                        {ws.name}
                      </h3>
                      <p className="truncate font-mono text-xs text-text-muted">
                        {ws.domain}
                      </p>
                    </div>
                    <StatusPill
                      status={ws.domainVerified ? "verified" : "pending"}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-secondary/50 p-2.5 text-center text-xs tabular-nums">
                    <div>
                      <p className="font-semibold text-text-primary">
                        {ws.usedSeats}
                      </p>
                      <p className="text-text-muted">Seats</p>
                    </div>
                    <div>
                      <p className="font-semibold text-text-primary">
                        {ws.usedRecords}
                      </p>
                      <p className="text-text-muted">Records</p>
                    </div>
                    <div>
                      <p className="font-semibold text-text-primary">
                        {ws.usedWebhooks}
                      </p>
                      <p className="text-text-muted">Hooks</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-text-muted">
                    <span className="font-mono">{ws.region}</span>
                    {isCurrent ? (
                      <span className="font-medium text-accent">Active</span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </SplitWorkspace>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t("workspaces.create")}
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-text-secondary">
              Name
            </span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="EMEA Operations"
              required
            />
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-text-secondary">
              Slug
            </span>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="emea-ops"
              required
            />
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-text-secondary">
              Domain
            </span>
            <Input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="emea.strut.local"
              required
            />
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-text-secondary">
              Plan
            </span>
            <Select
              value={plan}
              onValueChange={(v) =>
                setPlan(v as "starter" | "growth" | "enterprise")
              }
              options={[
                { value: "starter", label: "Starter" },
                { value: "growth", label: "Growth" },
                { value: "enterprise", label: "Enterprise" },
              ]}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {t("common.save")}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

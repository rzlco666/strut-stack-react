import {
  CircleCheck,
  Database,
  Eye,
  Globe,
  Layers,
  Persons,
} from "@gravity-ui/icons";
import type { WorkspaceItem } from "@strut/core";
import {
  Badge,
  Button,
  Card,
  CardContent,
  ContextMenu,
  Dialog,
  FormField,
  Input,
  InspectorSection,
  MetricStrip,
  NumberInput,
  PageHeader,
  ProgressBar,
  PropertyList,
  RadioGroup,
  SplitWorkspace,
  StatusPill,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useState } from "react";
import {
  resolveErrorMessage,
  setClientWorkspaceId,
  strutHooks,
} from "../lib/api-client";
import { ForbiddenView, useHasPermission } from "../lib/permissions";
import { useT } from "../lib/preferences";

export function WorkspacesPage() {
  const { t } = useT();
  const { toast } = useToast();
  const { data: me } = strutHooks.useMe();
  const activeWorkspaceId = me?.activeWorkspace.id ?? "";
  const isPlatformAdmin = me?.user.isPlatformAdmin ?? false;
  const canRead = useHasPermission("workspaces:read");
  const canManage = useHasPermission("workspaces:manage");

  const query = strutHooks.useWorkspaces({ enabled: canRead });
  const createMut = strutHooks.useCreateWorkspace();
  const updateMut = strutHooks.useUpdateWorkspace();
  const switchMut = strutHooks.useSwitchWorkspace();

  const [selected, setSelected] = useState<WorkspaceItem | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [domain, setDomain] = useState("");
  const [plan, setPlan] = useState<"starter" | "growth" | "enterprise">(
    "enterprise",
  );
  const [seatLimit, setSeatLimit] = useState<number | null>(50);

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
        seatLimit: seatLimit ?? 50,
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
          canManage && isPlatformAdmin ? (
            <Button onClick={() => setCreateOpen(true)}>
              {t("workspaces.create")}
            </Button>
          ) : null
        }
      />

      <MetricStrip
        items={[
          {
            label: t("workspaces.title"),
            value: items.length,
            detail: "Provisioned tenants",
            icon: <Layers className="h-3.5 w-3.5" />,
          },
          {
            label: "Verified domains",
            value: items.filter((w) => w.domainVerified).length,
            detail: "DNS & TLS active",
            icon: <Globe className="h-3.5 w-3.5 text-success" />,
          },
          {
            label: "Total seats",
            value: items.reduce((acc, w) => acc + w.usedSeats, 0),
            detail: "Across all orgs",
            icon: <Persons className="h-3.5 w-3.5" />,
          },
          {
            label: t("nav.records"),
            value: items.reduce((acc, w) => acc + w.usedRecords, 0),
            detail: "Scoped ledger rows",
            icon: <Database className="h-3.5 w-3.5" />,
          },
        ]}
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
                <div className="flex items-center gap-2">
                  {isPlatformAdmin ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={updateMut.isPending}
                      onClick={() => {
                        const nextStatus =
                          activeItem.status === "active"
                            ? "suspended"
                            : "active";
                        updateMut.mutate(
                          { id: activeItem.id, input: { status: nextStatus } },
                          {
                            onSuccess: (updated) => {
                              setSelected(updated);
                              toast({
                                title: t("common.saved"),
                                tone: "success",
                              });
                            },
                            onError: (err) =>
                              toast({
                                title: t("common.errorTitle"),
                                description: resolveErrorMessage(err, t),
                                tone: "destructive",
                              }),
                          },
                        );
                      }}
                    >
                      {activeItem.status === "active"
                        ? t("workspaces.suspend")
                        : t("workspaces.activate")}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    disabled={
                      switchMut.isPending || activeWorkspaceId === activeItem.id
                    }
                    variant={
                      activeWorkspaceId === activeItem.id
                        ? "secondary"
                        : "primary"
                    }
                    onClick={() => {
                      switchMut.mutate(activeItem.id, {
                        onSuccess: (freshMe) => {
                          setClientWorkspaceId(freshMe.activeWorkspace.id);
                          toast({
                            title: t("workspaces.switchSuccess", {
                              name: activeItem.name,
                            }),
                            description: `${activeItem.name} (${activeItem.region})`,
                            tone: "success",
                          });
                        },
                        onError: (err) =>
                          toast({
                            title: t("common.errorTitle"),
                            description: resolveErrorMessage(err, t),
                            tone: "destructive",
                          }),
                      });
                    }}
                  >
                    {activeWorkspaceId === activeItem.id
                      ? t("workspaces.activeBadge")
                      : t("workspaces.setActive")}
                  </Button>
                </div>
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
              <ContextMenu
                key={ws.id}
                items={[
                  {
                    id: "inspect",
                    label: "Inspect workspace",
                    icon: <Eye className="h-3.5 w-3.5" />,
                    onSelect: () => {
                      setSelected(ws);
                      setInspectorOpen(true);
                    },
                  },
                  {
                    id: "activate",
                    label: t("workspaces.setActive"),
                    icon: <CircleCheck className="h-3.5 w-3.5" />,
                    onSelect: () => {
                      switchMut.mutate(ws.id, {
                        onSuccess: (freshMe) => {
                          setClientWorkspaceId(freshMe.activeWorkspace.id);
                          toast({
                            title: t("workspaces.switchSuccess", {
                              name: ws.name,
                            }),
                            description: `${ws.name} (${ws.region})`,
                            tone: "success",
                          });
                        },
                      });
                    },
                  },
                ]}
              >
                <Card
                  onClick={() => {
                    setSelected(ws);
                    setInspectorOpen(true);
                  }}
                  className={
                    isCurrent
                      ? "cursor-pointer ring-1 ring-accent transition-colors"
                      : "cursor-pointer transition-colors hover:border-border-strong"
                  }
                >
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-surface-secondary font-mono text-meta font-semibold text-text-primary">
                          {ws.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-[14px] font-semibold text-text-primary">
                            {ws.name}
                          </h3>
                          <p className="truncate font-mono text-meta text-text-muted">
                            {ws.domain}
                          </p>
                        </div>
                      </div>
                      <StatusPill
                        status={ws.domainVerified ? "verified" : "pending"}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-control bg-surface-secondary/50 p-2.5 text-center text-meta tabular-nums">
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
                    <div className="flex items-center justify-between text-meta text-text-muted">
                      <span className="font-mono">{ws.region}</span>
                      <div className="flex items-center gap-2">
                        <Badge tone="neutral">{ws.plan}</Badge>
                        {isCurrent ? (
                          <span className="font-medium text-accent">
                            Active
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </ContextMenu>
            );
          })}
        </div>
      </SplitWorkspace>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t("workspaces.create")}
        description="Provision an isolated multi-tenant organization."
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
              form="workspace-form"
              disabled={createMut.isPending}
            >
              {t("common.save")}
            </Button>
          </>
        }
      >
        <form id="workspace-form" onSubmit={submit} className="space-y-4">
          <FormField label="Name" htmlFor="ws-name" required>
            <Input
              id="ws-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="EMEA Operations"
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Slug" htmlFor="ws-slug" required>
              <Input
                id="ws-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="emea-ops"
                required
              />
            </FormField>
            <FormField label="Seat limit" htmlFor="ws-seats">
              <NumberInput
                id="ws-seats"
                min={5}
                max={1000}
                step={5}
                value={seatLimit}
                onValueChange={setSeatLimit}
              />
            </FormField>
          </div>
          <FormField label="Domain" htmlFor="ws-domain" required>
            <Input
              id="ws-domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="emea.strut.local"
              required
            />
          </FormField>
          <FormField label="Plan">
            <RadioGroup
              variant="cards"
              columns={3}
              value={plan}
              onValueChange={setPlan}
              options={[
                { value: "starter", label: "Starter", description: "Up to 10" },
                { value: "growth", label: "Growth", description: "Up to 50" },
                {
                  value: "enterprise",
                  label: "Enterprise",
                  description: "Unlimited",
                  badge: "Pro",
                },
              ]}
            />
          </FormField>
        </form>
      </Dialog>
    </div>
  );
}

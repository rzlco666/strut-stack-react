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
  FormField,
  Input,
  NumberInput,
  ProgressBar,
  RadioGroup,
  StatusPill,
} from "@strut/ui-web";
import { Dialog } from "@strut/ui-web/overlays";
import {
  InspectorSection,
  MetricStrip,
  PageHeader,
  PropertyList,
  SplitWorkspace,
} from "@strut/ui-web/showcase";
import { type FormEvent, useState } from "react";
import { requireReadPermission, useAdminPageShell } from "../runtime";
import { useActionToast } from "./lib/use-action-toast";

function WorkspaceInspector({
  item,
  isPlatformAdmin,
  isCurrent,
  updatePending,
  switchPending,
  onToggleStatus,
  onSwitch,
}: {
  item: WorkspaceItem;
  isPlatformAdmin: boolean;
  isCurrent: boolean;
  updatePending: boolean;
  switchPending: boolean;
  onToggleStatus: () => void;
  onSwitch: () => void;
}) {
  const { t } = useAdminPageShell();
  const quotas = [
    { label: "Seats", used: item.usedSeats, limit: item.seatLimit },
    { label: "Records", used: item.usedRecords, limit: item.recordLimit },
    { label: "Webhooks", used: item.usedWebhooks, limit: item.webhookLimit },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <StatusPill status={item.status} />
        <div className="flex items-center gap-2">
          {isPlatformAdmin ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={updatePending}
              onClick={onToggleStatus}
            >
              {item.status === "active"
                ? t("workspaces.suspend")
                : t("workspaces.activate")}
            </Button>
          ) : null}
          <Button
            size="sm"
            disabled={switchPending || isCurrent}
            variant={isCurrent ? "secondary" : "primary"}
            onClick={onSwitch}
          >
            {isCurrent
              ? t("workspaces.activeBadge")
              : t("workspaces.setActive")}
          </Button>
        </div>
      </div>
      <InspectorSection title="Metadata">
        <PropertyList
          items={[
            { label: "ID", value: item.id, mono: true, copyable: true },
            { label: "Slug", value: item.slug, mono: true },
            { label: "Plan", value: item.plan },
            { label: "Region", value: item.region, mono: true },
            {
              label: "Domain verified",
              value: item.domainVerified ? "Verified" : "Pending",
            },
          ]}
        />
      </InspectorSection>
      <InspectorSection title="Resource quotas">
        <div className="space-y-3 text-xs">
          {quotas.map((q) => (
            <div key={q.label}>
              <div className="mb-1 flex justify-between text-text-secondary">
                <span>{q.label}</span>
                <span className="tabular-nums">
                  {q.used} / {q.limit}
                </span>
              </div>
              <ProgressBar
                value={Math.min(100, Math.round((q.used / q.limit) * 100))}
              />
            </div>
          ))}
        </div>
      </InspectorSection>
    </div>
  );
}

function WorkspaceCard({
  ws,
  isCurrent,
  onInspect,
  onSwitch,
}: {
  ws: WorkspaceItem;
  isCurrent: boolean;
  onInspect: () => void;
  onSwitch: () => void;
}) {
  const { t } = useAdminPageShell();
  return (
    <ContextMenu
      items={[
        {
          id: "inspect",
          label: "Inspect workspace",
          icon: <Eye className="h-3.5 w-3.5" />,
          onSelect: onInspect,
        },
        {
          id: "activate",
          label: t("workspaces.setActive"),
          icon: <CircleCheck className="h-3.5 w-3.5" />,
          onSelect: onSwitch,
        },
      ]}
    >
      <Card
        onClick={onInspect}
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
            <StatusPill status={ws.domainVerified ? "verified" : "pending"} />
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-control bg-surface-secondary/50 p-2.5 text-center text-meta tabular-nums">
            {[
              { label: "Seats", value: ws.usedSeats },
              { label: "Records", value: ws.usedRecords },
              { label: "Hooks", value: ws.usedWebhooks },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="font-semibold text-text-primary">{stat.value}</p>
                <p className="text-text-muted">{stat.label}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-meta text-text-muted">
            <span className="font-mono">{ws.region}</span>
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{ws.plan}</Badge>
              {isCurrent ? (
                <span className="font-medium text-accent">Active</span>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </ContextMenu>
  );
}

export function WorkspacesPage() {
  const { hooks, useHasPermission, setClientWorkspaceId, t } =
    useAdminPageShell();
  const { toastSuccess, toastError } = useActionToast();
  const { data: me } = hooks.useMe();
  const activeWorkspaceId = me?.activeWorkspace.id ?? "";
  const isPlatformAdmin = me?.user.isPlatformAdmin ?? false;
  const canRead = useHasPermission("workspaces:read");
  const canManage = useHasPermission("workspaces:manage");

  const query = hooks.useWorkspaces({ enabled: canRead });
  const createMut = hooks.useCreateWorkspace();
  const updateMut = hooks.useUpdateWorkspace();
  const switchMut = hooks.useSwitchWorkspace();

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

  const denied = requireReadPermission(canRead);
  if (denied) return denied;

  const items = query.data ?? [];
  const activeItem =
    selected ??
    items.find((w) => w.id === activeWorkspaceId) ??
    items[0] ??
    null;

  const handleSwitch = (ws: WorkspaceItem) => {
    switchMut.mutate(ws.id, {
      onSuccess: (freshMe) => {
        setClientWorkspaceId(freshMe.activeWorkspace.id);
        toastSuccess(
          t("workspaces.switchSuccess", { name: ws.name }),
          `${ws.name} (${ws.region})`,
        );
      },
      onError: (err) => toastError(err, t("common.errorTitle")),
    });
  };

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
          toastSuccess(t("common.saved"));
          setCreateOpen(false);
          setName("");
          setSlug("");
          setDomain("");
          setSelected(ws);
          setInspectorOpen(true);
        },
        onError: (err) => toastError(err, t("common.errorTitle")),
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
            <WorkspaceInspector
              item={activeItem}
              isPlatformAdmin={isPlatformAdmin}
              isCurrent={activeWorkspaceId === activeItem.id}
              updatePending={updateMut.isPending}
              switchPending={switchMut.isPending}
              onToggleStatus={() => {
                const status =
                  activeItem.status === "active" ? "suspended" : "active";
                updateMut.mutate(
                  { id: activeItem.id, input: { status } },
                  {
                    onSuccess: (updated) => {
                      setSelected(updated);
                      toastSuccess(t("common.saved"));
                    },
                    onError: (err) => toastError(err, t("common.errorTitle")),
                  },
                );
              }}
              onSwitch={() => handleSwitch(activeItem)}
            />
          ) : null
        }
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((ws) => (
            <WorkspaceCard
              key={ws.id}
              ws={ws}
              isCurrent={activeWorkspaceId === ws.id}
              onInspect={() => {
                setSelected(ws);
                setInspectorOpen(true);
              }}
              onSwitch={() => handleSwitch(ws)}
            />
          ))}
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

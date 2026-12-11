import type { WebhookEndpointItem } from "@strut/core";
import {
  Button,
  Card,
  CopyButton,
  FormField,
  Input,
  StatusPill,
  useToast,
} from "@strut/ui-web";
import { Dialog } from "@strut/ui-web/overlays";
import {
  InspectorSection,
  PageHeader,
  PropertyList,
  SplitWorkspace,
} from "@strut/ui-web/showcase";
import { type FormEvent, useState } from "react";
import { requireReadPermission, useAdminPageShell } from "../runtime";
import { useActionToast } from "./lib/use-action-toast";

const fmtOpt = (d: string | null | undefined, f: (v: string) => string) =>
  d ? f(d) : "—";

function WebhookSecretSection({
  secret,
  revealed,
}: {
  secret: string;
  revealed: string | null;
}) {
  return (
    <InspectorSection title="Signing secret">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-border-hairline bg-surface-secondary/50 px-3 py-2">
        <code className="truncate font-mono text-xs text-text-primary">
          {revealed ?? secret}
        </code>
        {revealed ? <CopyButton value={revealed} /> : null}
      </div>
    </InspectorSection>
  );
}

export function WebhooksPage() {
  const { hooks, useHasPermission, t, formatDate } = useAdminPageShell();
  const canRead = useHasPermission("webhooks:read");
  const canManage = useHasPermission("webhooks:manage");
  const { toast } = useToast();
  const { toastSuccess, toastError } = useActionToast();

  const query = hooks.useWebhooks(undefined, { enabled: canRead });
  const createMut = hooks.useCreateWebhook();
  const testMut = hooks.useSendTestWebhook();
  const rotateMut = hooks.useRotateWebhookSecret();
  const replayMut = hooks.useReplayWebhookDelivery();

  const [selected, setSelected] = useState<WebhookEndpointItem | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<{
    id: string;
    secret: string;
  } | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  const items = query.data ?? [];
  const activeItem =
    items.find((w) => w.id === selected?.id) ?? selected ?? items[0] ?? null;

  const deliveriesQuery = hooks.useWebhookDeliveries(activeItem?.id ?? "", {
    enabled: canRead && inspectorOpen && Boolean(activeItem?.id),
  });

  const denied = requireReadPermission(canRead);
  if (denied) return denied;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMut.mutate(
      {
        name,
        url,
        events: ["records.updated", "approvals.decided"],
      },
      {
        onSuccess: (created) => {
          toastSuccess(created.name);
          setCreateOpen(false);
          setName("");
          setUrl("");
          setSelected(created);
          setRevealedSecret({ id: created.id, secret: created.secret });
          setInspectorOpen(true);
        },
        onError: (err) => toastError(err, t("common.errorTitle")),
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("webhooks.title")}
        description={t("webhooks.subtitle")}
        actions={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              {t("webhooks.create")}
            </Button>
          ) : null
        }
      />

      <SplitWorkspace
        inspectorOpen={inspectorOpen && Boolean(activeItem)}
        onInspectorOpenChange={setInspectorOpen}
        inspectorTitle={activeItem?.name ?? t("webhooks.title")}
        inspectorDescription={activeItem?.url}
        inspector={
          activeItem ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusPill status={activeItem.status} />
                {canManage ? (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      disabled={testMut.isPending}
                      onClick={() =>
                        testMut.mutate(activeItem.id, {
                          onSuccess: () =>
                            toast({
                              title: t("webhooks.sendTest"),
                              tone: "success",
                            }),
                        })
                      }
                    >
                      {t("webhooks.sendTest")}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={rotateMut.isPending}
                      onClick={() =>
                        rotateMut.mutate(activeItem.id, {
                          onSuccess: (updated) => {
                            setSelected(updated);
                            setRevealedSecret({
                              id: updated.id,
                              secret: updated.secret,
                            });
                            toast({
                              title: t("webhooks.rotateSecret"),
                              tone: "success",
                            });
                          },
                        })
                      }
                    >
                      {t("webhooks.rotateSecret")}
                    </Button>
                  </div>
                ) : null}
              </div>

              <WebhookSecretSection
                secret={activeItem.secret}
                revealed={
                  revealedSecret?.id === activeItem.id
                    ? revealedSecret.secret
                    : null
                }
              />

              <InspectorSection title="Endpoint details">
                <PropertyList
                  items={[
                    {
                      label: "Workspace",
                      value: activeItem.workspaceId,
                      mono: true,
                    },
                    {
                      label: "Subscribed",
                      value: activeItem.events.join(", "),
                    },
                    {
                      label: "Last delivery",
                      value: fmtOpt(activeItem.lastDeliveryAt, formatDate),
                    },
                  ]}
                />
              </InspectorSection>

              <InspectorSection title="Recent deliveries">
                <div className="space-y-2">
                  {(deliveriesQuery.data ?? []).map((del) => (
                    <div
                      key={del.id}
                      className="rounded-xl border border-border-hairline bg-surface-secondary/40 p-3 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-text-primary">
                          {del.eventType}
                        </span>
                        <div className="flex items-center gap-2">
                          <StatusPill
                            status={del.success ? "delivered" : "failed"}
                          />
                          <span className="font-mono text-text-muted">
                            {del.statusCode} · {del.latencyMs}ms
                          </span>
                        </div>
                      </div>
                      {canManage ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={replayMut.isPending}
                          onClick={() =>
                            replayMut.mutate(del.id, {
                              onSuccess: () => {
                                deliveriesQuery.refetch();
                                toast({
                                  title: t("webhooks.replay"),
                                  tone: "success",
                                });
                              },
                            })
                          }
                        >
                          {t("webhooks.replay")}
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </InspectorSection>
            </div>
          ) : null
        }
      >
        <Card className="overflow-hidden">
          <div className="divide-y divide-border-hairline">
            {items.map((ep) => (
              <button
                key={ep.id}
                type="button"
                onClick={() => {
                  setSelected(ep);
                  setInspectorOpen(true);
                }}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-surface-secondary/50"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-[13px] font-medium text-text-primary">
                    {ep.name}
                  </p>
                  <p className="truncate font-mono text-xs text-text-muted">
                    {ep.url}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-text-muted tabular-nums">
                    {ep.events.length} events
                  </span>
                  <StatusPill status={ep.status} />
                </div>
              </button>
            ))}
          </div>
        </Card>
      </SplitWorkspace>

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={t("webhooks.create")}
        description="Register an HMAC-signed outbound webhook endpoint."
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
              form="webhook-form"
              disabled={createMut.isPending}
            >
              {t("common.save")}
            </Button>
          </>
        }
      >
        <form id="webhook-form" onSubmit={handleCreate} className="space-y-4">
          <FormField label="Name" htmlFor="wh-name" required>
            <Input
              id="wh-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Audit SIEM Sink"
              required
            />
          </FormField>
          <FormField label="Endpoint URL" htmlFor="wh-url" required>
            <Input
              id="wh-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://hooks.example.com/strut"
              required
            />
          </FormField>
        </form>
      </Dialog>
    </div>
  );
}

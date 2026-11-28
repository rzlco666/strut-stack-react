import { Key, Plus } from "@gravity-ui/icons";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CopyButton,
  Dialog,
  EmptyState,
  Input,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../../lib/api-client";
import { useT } from "../../lib/preferences";

export function ApiKeysSection({ canManage }: { canManage: boolean }) {
  const { t, formatDate } = useT();
  const { toast } = useToast();
  const keysQuery = strutHooks.useApiKeys();
  const createMut = strutHooks.useCreateApiKey();
  const revokeMut = strutHooks.useRevokeApiKey();

  const [name, setName] = useState("");
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createMut.mutate(
      { name: name.trim(), scopes: ["records:read", "records:create"] },
      {
        onSuccess: (res) => {
          setName("");
          setCreatedSecret(res.secret);
          toast({ title: t("common.created") });
        },
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
          }),
      },
    );
  };

  const keys = keysQuery.data ?? [];

  return (
    <div className="space-y-4">
      {canManage ? (
        <Card className="p-4">
          <form onSubmit={handleCreate} className="flex flex-wrap gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New API key name (e.g. CI Pipeline)"
              className="max-w-xs"
            />
            <Button type="submit" size="sm" pill disabled={createMut.isPending}>
              <Plus className="h-3.5 w-3.5" />
              Create API key
            </Button>
          </form>
        </Card>
      ) : null}

      {keys.length === 0 ? (
        <EmptyState
          icon={<Key className="h-4 w-4" />}
          title="No API keys yet"
          description="Create a scoped key to access Strut Stack from scripts or CI."
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border-hairline p-0">
            {keys.map((k) => (
              <div
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-text-primary">
                      {k.name}
                    </span>
                    <span className="font-mono text-text-muted">
                      {k.prefix}…
                    </span>
                    <Badge tone={k.revokedAt ? "destructive" : "success"} dot>
                      {k.revokedAt ? "Revoked" : "Active"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 tabular-nums text-text-muted">
                    Created {formatDate(k.createdAt)} · {k.scopes.join(", ")}
                  </p>
                </div>
                {canManage && !k.revokedAt ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      revokeMut.mutate(k.id, {
                        onSuccess: () => toast({ title: t("common.deleted") }),
                      })
                    }
                  >
                    {t("profile.revoke")}
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(createdSecret)}
        onOpenChange={(o) => {
          if (!o) setCreatedSecret(null);
        }}
        title="API key created"
        description="Copy this secret now. You will not be able to view it again."
      >
        {createdSecret ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border-hairline bg-field p-3">
            <code className="truncate font-mono text-xs text-text-primary">
              {createdSecret}
            </code>
            <CopyButton value={createdSecret} label="Copy" />
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

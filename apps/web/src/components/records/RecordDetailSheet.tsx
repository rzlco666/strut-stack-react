import type { StrutRecord } from "@strut/core";
import {
  Avatar,
  Badge,
  Button,
  CopyButton,
  Input,
  KeyValueList,
  Sheet,
  StatusPill,
  useToast,
} from "@strut/ui-web";
import { type FormEvent, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../../lib/api-client";
import { useT } from "../../lib/preferences";

export function RecordDetailSheet({
  record,
  onClose,
  canUpdate,
  onEdit,
}: {
  record: StrutRecord | null;
  onClose: () => void;
  canUpdate: boolean;
  onEdit: (r: StrutRecord) => void;
}) {
  const { t, formatCurrencyUSD, formatDate } = useT();
  const { toast } = useToast();
  const [commentBody, setCommentBody] = useState("");
  const commentsQuery = strutHooks.useRecordComments(record?.id ?? "", {
    enabled: Boolean(record),
  });
  const addCommentMut = strutHooks.useCreateRecordComment();
  const updateMut = strutHooks.useUpdateRecord();

  const submitComment = (e: FormEvent) => {
    e.preventDefault();
    if (!record || !commentBody.trim()) return;
    addCommentMut.mutate(
      { recordId: record.id, input: { body: commentBody.trim() } },
      {
        onSuccess: () => setCommentBody(""),
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
          }),
      },
    );
  };

  return (
    <Sheet
      open={Boolean(record)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={record?.title ?? ""}
      description={record?.code}
    >
      {record ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusPill status={record.status} />
              <Badge tone="neutral" className="capitalize">
                {record.priority}
              </Badge>
              <Badge tone="accent" className="capitalize">
                {record.category}
              </Badge>
            </div>
            <CopyButton value={record.code} label={record.code} />
          </div>

          {canUpdate ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {(["draft", "active", "archived"] as const).map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={record.status === st ? "primary" : "secondary"}
                  disabled={updateMut.isPending || record.status === st}
                  onClick={() =>
                    updateMut.mutate(
                      { id: record.id, input: { status: st } },
                      {
                        onSuccess: () => toast({ title: t("common.updated") }),
                      },
                    )
                  }
                >
                  {st}
                </Button>
              ))}
            </div>
          ) : null}

          <div className="rounded-xl border border-border-hairline bg-surface-secondary/50 p-4">
            <p className="text-xs text-text-muted">{t("records.colAmount")}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">
              {formatCurrencyUSD(record.amountCents)}
            </p>
          </div>

          <KeyValueList
            items={[
              {
                label: t("records.colOwner"),
                value: (
                  <span className="inline-flex items-center gap-2">
                    <Avatar name={record.ownerName} size="xs" />
                    <span>{record.ownerName}</span>
                  </span>
                ),
              },
              { label: "Department", value: record.department ?? "General" },
              {
                label: "Due date",
                value: record.dueDate ? formatDate(record.dueDate) : "—",
              },
              {
                label: t("records.colCreated"),
                value: formatDate(record.createdAt),
              },
              { label: "ID", value: record.id, mono: true },
            ]}
          />

          {record.tags && record.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {record.tags.map((tag) => (
                <Badge key={tag} tone="neutral">
                  #{tag}
                </Badge>
              ))}
            </div>
          ) : null}

          {record.notes ? (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-text-muted">
                {t("records.fieldNotes")}
              </p>
              <p className="rounded-xl border border-border-hairline bg-surface-elevated p-3 text-xs leading-relaxed text-text-secondary">
                {record.notes}
              </p>
            </div>
          ) : null}

          <div className="space-y-2.5 border-t border-border-hairline pt-4">
            <p className="text-xs font-medium text-text-primary">
              Comments ({commentsQuery.data?.length ?? 0})
            </p>
            <div className="max-h-40 space-y-2 overflow-y-auto strut-scrollbar">
              {(commentsQuery.data ?? []).map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-border-hairline bg-surface-secondary/40 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text-primary">
                      {c.authorName}
                    </span>
                    <span className="text-[10px] tabular-nums text-text-muted">
                      {formatDate(c.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-text-secondary">{c.body}</p>
                </div>
              ))}
            </div>
            {canUpdate ? (
              <form onSubmit={submitComment} className="flex gap-2">
                <Input
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Add a comment..."
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={addCommentMut.isPending || !commentBody.trim()}
                >
                  Send
                </Button>
              </form>
            ) : null}
          </div>

          {canUpdate ? (
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                {t("common.close")}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(record);
                }}
              >
                {t("common.edit")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}

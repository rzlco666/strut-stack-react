import type { AuditLogEntry } from "@strut/core";
import {
  Badge,
  CopyButton,
  DiffViewer,
  KeyValueList,
  Sheet,
} from "@strut/ui-web";
import { useT } from "../../lib/preferences";

export function AuditDetailSheet({
  entry,
  onClose,
}: {
  entry: AuditLogEntry | null;
  onClose: () => void;
}) {
  const { t, formatDate } = useT();
  const meta = entry?.metadata as
    | { before?: Record<string, unknown>; after?: Record<string, unknown> }
    | null
    | undefined;
  const hasDiff = Boolean(meta?.before || meta?.after);
  const prettyMeta = entry?.metadata
    ? JSON.stringify(entry.metadata, null, 2)
    : null;

  return (
    <Sheet
      open={Boolean(entry)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={entry?.action ?? ""}
      description={entry?.resource}
    >
      {entry ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone="accent" dot>
                {entry.resource}
              </Badge>
              <Badge
                tone={
                  entry.severity === "critical"
                    ? "destructive"
                    : entry.severity === "warning"
                      ? "warning"
                      : "neutral"
                }
                dot
              >
                {entry.severity}
              </Badge>
            </div>
            <CopyButton value={entry.id} label="Event ID" />
          </div>

          <KeyValueList
            items={[
              { label: t("audit.actor"), value: entry.actorEmail ?? "system" },
              { label: t("audit.action"), value: entry.action, mono: true },
              { label: t("audit.resource"), value: entry.resource },
              {
                label: t("audit.target"),
                value: entry.targetId ?? "—",
                mono: true,
              },
              {
                label: "IP address",
                value: entry.ipAddress ?? "—",
                mono: true,
              },
              {
                label: t("audit.timestamp"),
                value: formatDate(entry.createdAt),
              },
            ]}
          />

          {hasDiff ? (
            <div className="space-y-2">
              <span className="text-xs font-medium text-text-muted">
                Changes
              </span>
              <DiffViewer before={meta?.before} after={meta?.after} />
            </div>
          ) : null}

          {prettyMeta ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-text-muted">
                  Metadata
                </span>
                <CopyButton value={prettyMeta} label="JSON" />
              </div>
              <pre className="max-h-64 overflow-auto rounded-xl border border-border-hairline bg-field p-3 font-mono text-[11px] leading-relaxed text-text-secondary strut-scrollbar">
                {prettyMeta}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}

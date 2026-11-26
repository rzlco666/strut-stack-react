import {
  CreateRecordInputSchema,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  RECORD_STATUSES,
  type StrutRecord,
} from "@strut/core";
import { Button, Input, Select, Sheet, useToast } from "@strut/ui-web";
import { type FormEvent, useEffect, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../../lib/api-client";
import { useT } from "../../lib/preferences";

export function RecordFormSheet({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: StrutRecord | null;
}) {
  const { t } = useT();
  const { toast } = useToast();
  const createMut = strutHooks.useCreateRecord();
  const updateMut = strutHooks.useUpdateRecord();

  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<"draft" | "active" | "archived">(
    "active",
  );
  const [priority, setPriority] = useState<
    "low" | "medium" | "high" | "critical"
  >("medium");
  const [category, setCategory] = useState<
    "operations" | "engineering" | "finance" | "security"
  >("operations");
  const [amountUsd, setAmountUsd] = useState("100.00");
  const [ownerName, setOwnerName] = useState("Aria Vance");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setTitle(editing.title);
      setStatus(editing.status);
      setPriority(editing.priority);
      setCategory(editing.category);
      setAmountUsd((editing.amountCents / 100).toFixed(2));
      setOwnerName(editing.ownerName);
      setNotes(editing.notes ?? "");
    } else {
      setTitle("");
      setStatus("active");
      setPriority("medium");
      setCategory("operations");
      setAmountUsd("100.00");
      setOwnerName("Aria Vance");
      setNotes("");
    }
  }, [open, editing]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const amountCents = Math.round(Number(amountUsd) * 100);
    const parsed = CreateRecordInputSchema.safeParse({
      title,
      status,
      priority,
      category,
      amountCents: Number.isFinite(amountCents) ? amountCents : -1,
      ownerName,
      notes: notes.trim() || null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("error.VALIDATION_ERROR"));
      return;
    }
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, input: parsed.data });
        toast({ title: t("common.updated") });
      } else {
        await createMut.mutateAsync(parsed.data);
        toast({ title: t("common.created") });
      }
      onOpenChange(false);
    } catch (err) {
      setError(resolveErrorMessage(err, t));
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t("records.editRecord") : t("records.newRecord")}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label
            htmlFor="rec-title"
            className="mb-1 block text-xs font-medium text-text-muted"
          >
            {t("records.fieldTitle")}
          </label>
          <Input
            id="rec-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="mb-1 block text-xs font-medium text-text-muted">
              {t("records.fieldStatus")}
            </span>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as typeof status)}
              options={RECORD_STATUSES.map((s) => ({ value: s, label: s }))}
              className="w-full"
            />
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-text-muted">
              {t("records.fieldPriority")}
            </span>
            <Select
              value={priority}
              onValueChange={(v) => setPriority(v as typeof priority)}
              options={RECORD_PRIORITIES.map((p) => ({ value: p, label: p }))}
              className="w-full"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="mb-1 block text-xs font-medium text-text-muted">
              {t("records.fieldCategory")}
            </span>
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as typeof category)}
              options={RECORD_CATEGORIES.map((c) => ({ value: c, label: c }))}
              className="w-full"
            />
          </div>
          <div>
            <label
              htmlFor="rec-amount"
              className="mb-1 block text-xs font-medium text-text-muted"
            >
              {t("records.fieldAmountUsd")}
            </label>
            <Input
              id="rec-amount"
              type="number"
              step="0.01"
              min="0"
              required
              value={amountUsd}
              onChange={(e) => setAmountUsd(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label
            htmlFor="rec-owner"
            className="mb-1 block text-xs font-medium text-text-muted"
          >
            {t("records.fieldOwner")}
          </label>
          <Input
            id="rec-owner"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
          />
        </div>
        <div>
          <label
            htmlFor="rec-notes"
            className="mb-1 block text-xs font-medium text-text-muted"
          >
            {t("records.fieldNotes")}
          </label>
          <Input
            id="rec-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        {error ? (
          <p className="rounded-xl bg-destructive-soft px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={createMut.isPending || updateMut.isPending}
          >
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

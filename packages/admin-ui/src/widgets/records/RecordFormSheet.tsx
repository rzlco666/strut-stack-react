import {
  CreateRecordInputSchema,
  RECORD_CATEGORIES,
  RECORD_PRIORITIES,
  RECORD_STATUSES,
  type StrutRecord,
} from "@strut/core";
import {
  Button,
  FormField,
  Input,
  NumberInput,
  Select,
  Textarea,
  useToast,
} from "@strut/ui-web";
import { Sheet } from "@strut/ui-web/overlays";
import { type FormEvent, useEffect, useId, useState } from "react";
import { useAdminPageShell } from "../../runtime";

export function RecordFormSheet({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: StrutRecord | null;
}) {
  const { hooks, t, resolveErrorMessage } = useAdminPageShell();
  const { toast } = useToast();
  const createMut = hooks.useCreateRecord();
  const updateMut = hooks.useUpdateRecord();

  const statusId = useId();
  const priorityId = useId();
  const categoryId = useId();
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
  const [amountUsd, setAmountUsd] = useState<number | null>(100);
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
      setAmountUsd(editing.amountCents / 100);
      setOwnerName(editing.ownerName);
      setNotes(editing.notes ?? "");
    } else {
      setTitle("");
      setStatus("active");
      setPriority("medium");
      setCategory("operations");
      setAmountUsd(100);
      setOwnerName("Aria Vance");
      setNotes("");
    }
  }, [open, editing]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const amountCents = Math.round((amountUsd ?? -1) * 100);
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
        toast({
          title: t("common.updated"),
          description: parsed.data.title,
          tone: "success",
        });
      } else {
        await createMut.mutateAsync(parsed.data);
        toast({
          title: t("common.created"),
          description: parsed.data.title,
          tone: "success",
        });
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
      description={
        editing
          ? `${editing.code} · ${editing.ownerName}`
          : t("records.subtitle")
      }
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            form="record-form"
            disabled={createMut.isPending || updateMut.isPending}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form id="record-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label={t("records.fieldTitle")} htmlFor="rec-title" required>
          <Input
            id="rec-title"
            required
            placeholder="e.g. SOC 2 Type II evidence collection"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField label={t("records.fieldStatus")} htmlFor={statusId}>
            <Select
              id={statusId}
              value={status}
              onValueChange={(v) => setStatus(v as typeof status)}
              options={RECORD_STATUSES.map((s) => ({
                value: s,
                label: t(`status.${s}` as Parameters<typeof t>[0]),
                dotTone:
                  s === "active"
                    ? "success"
                    : s === "draft"
                      ? "warning"
                      : "neutral",
              }))}
              className="w-full"
            />
          </FormField>
          <FormField label={t("records.fieldPriority")} htmlFor={priorityId}>
            <Select
              id={priorityId}
              value={priority}
              onValueChange={(v) => setPriority(v as typeof priority)}
              options={RECORD_PRIORITIES.map((p) => ({
                value: p,
                label: t(`priority.${p}` as Parameters<typeof t>[0]),
                dotTone:
                  p === "critical" || p === "high"
                    ? "destructive"
                    : p === "medium"
                      ? "warning"
                      : "neutral",
              }))}
              className="w-full"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField label={t("records.fieldCategory")} htmlFor={categoryId}>
            <Select
              id={categoryId}
              value={category}
              onValueChange={(v) => setCategory(v as typeof category)}
              options={RECORD_CATEGORIES.map((c) => ({
                value: c,
                label: t(`category.${c}` as Parameters<typeof t>[0]),
              }))}
              className="w-full"
            />
          </FormField>
          <FormField label={t("records.fieldAmountUsd")} htmlFor="rec-amount">
            <NumberInput
              id="rec-amount"
              prefix="$"
              min={0}
              step={10}
              value={amountUsd}
              onValueChange={setAmountUsd}
            />
          </FormField>
        </div>

        <FormField label={t("records.fieldOwner")} htmlFor="rec-owner" required>
          <Input
            id="rec-owner"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
          />
        </FormField>

        <FormField label={t("records.fieldNotes")} htmlFor="rec-notes">
          <Textarea
            id="rec-notes"
            rows={3}
            placeholder="Operational context or audit notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>

        {error ? (
          <p className="rounded-control bg-destructive-soft px-3 py-2 text-meta text-destructive">
            {error}
          </p>
        ) : null}
      </form>
    </Sheet>
  );
}

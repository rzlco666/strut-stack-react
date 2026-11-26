import type { RoleDto } from "@strut/core";
import { Button, Input, Sheet, useToast } from "@strut/ui-web";
import { type FormEvent, useEffect, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../../lib/api-client";
import { useT } from "../../lib/preferences";

export function RoleFormSheet({
  open,
  onOpenChange,
  editing,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: RoleDto | null;
  onCreated: (id: string) => void;
}) {
  const { t } = useT();
  const { toast } = useToast();
  const createMut = strutHooks.useCreateRole();
  const updateMut = strutHooks.useUpdateRole();
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) return;
    setSlug(editing?.slug ?? "");
    setName(editing?.name ?? "");
    setDescription(editing?.description ?? "");
  }, [open, editing]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await updateMut.mutateAsync({
          id: editing.id,
          input: { name, description: description || null },
        });
        toast({ title: t("common.updated") });
      } else {
        const created = await createMut.mutateAsync({
          slug,
          name,
          description: description || null,
          permissions: [],
        });
        onCreated(created.id);
        toast({ title: t("common.created") });
      }
      onOpenChange(false);
    } catch (err) {
      toast({
        title: t("common.errorTitle"),
        description: resolveErrorMessage(err, t),
      });
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t("rbac.editRole") : t("rbac.newRole")}
    >
      <form onSubmit={submit} className="space-y-3">
        {!editing ? (
          <Input
            required
            placeholder="slug (e.g. auditor)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
        ) : null}
        <Input
          required
          placeholder={t("auth.name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            type="button"
            onClick={() => onOpenChange(false)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={createMut.isPending || updateMut.isPending}
          >
            {editing ? t("common.save") : t("common.create")}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

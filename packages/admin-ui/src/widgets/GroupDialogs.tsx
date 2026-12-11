import type { GroupDto, RoleDto, UserSummary } from "@strut/core";
import { Button, Checkbox, Input, useToast } from "@strut/ui-web";
import { Sheet } from "@strut/ui-web/overlays";
import { type FormEvent, useEffect, useState } from "react";
import { useAdminPageShell } from "../runtime";

export function GroupFormSheet({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: GroupDto | null;
}) {
  const { hooks, t, resolveErrorMessage } = useAdminPageShell();
  const { toast } = useToast();
  const createMut = hooks.useCreateGroup();
  const updateMut = hooks.useUpdateGroup();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) return;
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
        await createMut.mutateAsync({
          name,
          description: description || null,
        });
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
      title={editing ? t("groups.editGroup") : t("groups.newGroup")}
    >
      <form onSubmit={submit} className="space-y-3">
        <Input
          required
          minLength={2}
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
          <Button type="submit">{t("common.save")}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function GroupMembershipSheet({
  group,
  onClose,
  users,
  roles,
}: {
  group: GroupDto | null;
  onClose: () => void;
  users: UserSummary[];
  roles: RoleDto[];
}) {
  const { hooks, t, resolveErrorMessage } = useAdminPageShell();
  const { toast } = useToast();
  const setMembersMut = hooks.useSetGroupMembers();
  const setRolesMut = hooks.useSetGroupRoles();
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [roleIds, setRoleIds] = useState<string[]>([]);

  useEffect(() => {
    if (!group) return;
    setMemberIds(group.memberIds);
    setRoleIds(group.roleIds);
  }, [group]);

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const save = async () => {
    if (!group) return;
    try {
      await setMembersMut.mutateAsync({ id: group.id, userIds: memberIds });
      await setRolesMut.mutateAsync({ id: group.id, roleIds });
      toast({ title: t("common.saved") });
      onClose();
    } catch (err) {
      toast({
        title: t("common.errorTitle"),
        description: resolveErrorMessage(err, t),
      });
    }
  };

  return (
    <Sheet
      open={Boolean(group)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={group?.name}
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-text-muted">
            {t("groups.roles")}
          </p>
          {roles.map((r) => (
            <div key={r.id}>
              <Checkbox
                checked={roleIds.includes(r.id)}
                onCheckedChange={() => setRoleIds((p) => toggle(p, r.id))}
                label={r.name}
              />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold text-text-muted">
            {t("groups.members")}
          </p>
          {users.map((u) => (
            <div key={u.id}>
              <Checkbox
                checked={memberIds.includes(u.id)}
                onCheckedChange={() => setMemberIds((p) => toggle(p, u.id))}
                label={`${u.name} (${u.email})`}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save}>{t("common.save")}</Button>
        </div>
      </div>
    </Sheet>
  );
}

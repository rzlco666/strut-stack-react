import type { GroupDto, RoleDto, UserSummary } from "@strut/core";
import { Button, Checkbox, Input, useToast } from "@strut/ui-web";
import { Dialog, Sheet } from "@strut/ui-web/overlays";
import { type FormEvent, useEffect, useState } from "react";
import { useAdminPageShell } from "../runtime";

export function UserFormSheet({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: UserSummary | null;
}) {
  const { hooks, t, resolveErrorMessage } = useAdminPageShell();
  const { toast } = useToast();
  const createMut = hooks.useCreateUser();
  const updateMut = hooks.useUpdateUser();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setEmail(editing?.email ?? "");
    setPassword("");
  }, [open, editing]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, input: { name, email } });
        toast({ title: t("common.updated") });
      } else {
        await createMut.mutateAsync({
          name,
          email,
          password,
          roleIds: [],
          groupIds: [],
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
      title={editing ? t("users.editUser") : t("users.newUser")}
    >
      <form onSubmit={submit} className="space-y-3">
        <Input
          placeholder={t("auth.name")}
          required
          minLength={2}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          placeholder={t("auth.email")}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {!editing ? (
          <Input
            placeholder={t("auth.password")}
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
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

export function UserAssignSheet({
  user,
  onClose,
  roles,
  groups,
}: {
  user: UserSummary | null;
  onClose: () => void;
  roles: RoleDto[];
  groups: GroupDto[];
}) {
  const { hooks, t, resolveErrorMessage } = useAdminPageShell();
  const { toast } = useToast();
  const assignRoles = hooks.useAssignUserRoles();
  const assignGroups = hooks.useAssignUserGroups();
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [groupIds, setGroupIds] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    setRoleIds(user.roles.map((r) => r.id));
    setGroupIds(user.groups.map((g) => g.id));
  }, [user]);

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const save = async () => {
    if (!user) return;
    try {
      await assignRoles.mutateAsync({ id: user.id, roleIds });
      await assignGroups.mutateAsync({ id: user.id, groupIds });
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
      open={Boolean(user)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t("users.assignRoles")}
      description={user?.email}
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-text-muted">
            {t("nav.rbac")}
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
            {t("nav.groups")}
          </p>
          {groups.map((g) => (
            <div key={g.id}>
              <Checkbox
                checked={groupIds.includes(g.id)}
                onCheckedChange={() => setGroupIds((p) => toggle(p, g.id))}
                label={g.name}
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

export function ResetPasswordDialog({
  user,
  onClose,
}: {
  user: UserSummary | null;
  onClose: () => void;
}) {
  const { hooks, t, resolveErrorMessage } = useAdminPageShell();
  const { toast } = useToast();
  const resetMut = hooks.useResetUserPassword();
  const [pw, setPw] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await resetMut.mutateAsync({ id: user.id, newPassword: pw });
      toast({ title: t("common.saved") });
      setPw("");
      onClose();
    } catch (err) {
      toast({
        title: t("common.errorTitle"),
        description: resolveErrorMessage(err, t),
      });
    }
  };

  return (
    <Dialog
      open={Boolean(user)}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t("users.resetPassword")}
      description={user?.email}
    >
      <form onSubmit={submit} className="space-y-3">
        <Input
          type="password"
          required
          minLength={8}
          placeholder={t("profile.newPassword")}
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit">{t("common.save")}</Button>
        </div>
      </form>
    </Dialog>
  );
}

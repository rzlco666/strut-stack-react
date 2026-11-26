import {
  type PermissionDto,
  type RoleDto,
  WILDCARD_PERMISSION,
} from "@strut/core";
import { Badge, Button, Checkbox, useToast } from "@strut/ui-web";
import { useEffect, useState } from "react";
import { resolveErrorMessage, strutHooks } from "../../lib/api-client";
import { useT } from "../../lib/preferences";

export function PermissionMatrix({
  role,
  permissions,
  canManage,
}: {
  role: RoleDto;
  permissions: PermissionDto[];
  canManage: boolean;
}) {
  const { t } = useT();
  const { toast } = useToast();
  const updatePerms = strutHooks.useUpdateRolePermissions();
  const [selected, setSelected] = useState<string[]>(role.permissions);

  useEffect(() => {
    setSelected(role.permissions);
  }, [role]);

  const hasWildcard = selected.includes(WILDCARD_PERMISSION);
  const grouped = permissions.reduce<Record<string, PermissionDto[]>>(
    (acc, p) => {
      acc[p.resource] ??= [];
      acc[p.resource]?.push(p);
      return acc;
    },
    {},
  );

  const toggle = (code: string) => {
    setSelected((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const save = () => {
    updatePerms.mutate(
      { id: role.id, permissions: selected },
      {
        onSuccess: () => toast({ title: t("common.saved") }),
        onError: (err) =>
          toast({
            title: t("common.errorTitle"),
            description: resolveErrorMessage(err, t),
          }),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">{role.name}</h2>
          {hasWildcard ? <Badge tone="accent">*:*</Badge> : null}
        </div>
        {canManage ? (
          <Button size="sm" onClick={save} disabled={updatePerms.isPending}>
            {t("common.save")}
          </Button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Object.entries(grouped).map(([resource, perms]) => (
          <div
            key={resource}
            className="rounded-xl border border-border-hairline bg-surface/50 p-3"
          >
            <p className="mb-2 text-xs font-semibold capitalize">{resource}</p>
            <div className="space-y-1.5">
              {perms.map((p) => (
                <div key={p.code}>
                  <Checkbox
                    checked={hasWildcard || selected.includes(p.code)}
                    disabled={!canManage || hasWildcard}
                    onCheckedChange={() => toggle(p.code)}
                    label={p.action}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border-hairline bg-surface/50 p-3">
        <p className="mb-2 text-xs font-semibold text-text-muted tabular-nums">
          Effective permissions ({hasWildcard ? "all" : selected.length})
        </p>
        <div className="flex flex-wrap gap-1">
          {(hasWildcard ? [WILDCARD_PERMISSION] : selected).map((code) => (
            <Badge key={code} tone="neutral">
              {code}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}

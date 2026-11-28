import {
  type PermissionDto,
  type RoleDto,
  WILDCARD_PERMISSION,
} from "@strut/core";
import {
  AlertBanner,
  Badge,
  Button,
  Checkbox,
  ProgressBar,
  SearchInput,
  useToast,
} from "@strut/ui-web";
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
  const [search, setSearch] = useState("");

  useEffect(() => {
    setSelected(role.permissions);
  }, [role]);

  const hasWildcard = selected.includes(WILDCARD_PERMISSION);
  const filtered = permissions.filter((p) =>
    p.code.toLowerCase().includes(search.toLowerCase()),
  );
  const grouped = filtered.reduce<Record<string, PermissionDto[]>>((acc, p) => {
    acc[p.resource] ??= [];
    acc[p.resource]?.push(p);
    return acc;
  }, {});

  const toggle = (code: string) => {
    setSelected((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const toggleResource = (perms: PermissionDto[]) => {
    const codes = perms.map((p) => p.code);
    const allSelected = codes.every((c) => selected.includes(c));
    setSelected((prev) =>
      allSelected
        ? prev.filter((c) => !codes.includes(c))
        : Array.from(new Set([...prev, ...codes])),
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

  const grantedCount = hasWildcard ? permissions.length : selected.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-text-primary">
            {role.name}
          </h2>
          {hasWildcard ? (
            <Badge tone="accent" dot>
              *:*
            </Badge>
          ) : null}
        </div>
        {canManage ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSelected(role.permissions)}
            >
              {t("common.reset")}
            </Button>
            <Button
              size="sm"
              pill
              onClick={save}
              disabled={updatePerms.isPending || hasWildcard}
            >
              {t("common.save")}
            </Button>
          </div>
        ) : null}
      </div>

      {role.isSystem ? (
        <AlertBanner
          tone="info"
          title={t("rbac.systemRole")}
          description="System roles are protected against permission stripping."
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t("common.search")}
          className="w-60"
        />
        <div className="w-48">
          <ProgressBar
            value={grantedCount}
            max={Math.max(1, permissions.length)}
            tone="accent"
            showValue
            label={`${grantedCount} / ${permissions.length}`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Object.entries(grouped).map(([resource, perms]) => {
          const allChecked = perms.every(
            (p) => hasWildcard || selected.includes(p.code),
          );
          return (
            <div
              key={resource}
              className="rounded-xl border border-border-hairline bg-surface-secondary/45 p-3.5"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <p className="text-xs font-semibold capitalize text-text-primary">
                  {resource}
                </p>
                {canManage && !hasWildcard ? (
                  <button
                    type="button"
                    onClick={() => toggleResource(perms)}
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    {allChecked ? t("common.reset") : t("common.all")}
                  </button>
                ) : null}
              </div>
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
          );
        })}
      </div>
    </div>
  );
}

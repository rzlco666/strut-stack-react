import {
  defaultExpr,
  editExpr,
  enumConstName,
  fieldControl,
  parseExpr,
} from "./templates-web-helpers";
import { type CrudSpec, slugToCamel, slugToPascal } from "./types";

export function renderWebSheet(spec: CrudSpec): string {
  const pascal = slugToPascal(spec.slug);
  const camel = slugToCamel(spec.slug);
  const s = spec.slug;
  const hasSelect = spec.fields.some((f) => f.type === "enum");
  const hasSwitch = spec.fields.some((f) => f.type === "boolean");
  const hasInput = spec.fields.some(
    (f) => f.type !== "enum" && f.type !== "boolean",
  );
  const enumConsts = spec.fields
    .filter((f) => f.type === "enum")
    .map((f) => enumConstName(s, f.name));
  const uiImports = [
    "Button",
    ...(hasInput ? ["Input"] : []),
    ...(hasSelect ? ["Select"] : []),
    ...(hasSwitch ? ["Switch"] : []),
    "useToast",
  ].join(", ");
  const coreImports = [
    `Create${pascal}InputSchema`,
    `type ${pascal}`,
    ...enumConsts,
  ].join(", ");
  const stateHooks = spec.fields
    .map(
      (f) =>
        `  const [${f.name}, set_${f.name}] = useState(${defaultExpr(f)});`,
    )
    .join("\n");
  const resetEdit = spec.fields
    .map((f) => `      set_${f.name}(${editExpr(f)});`)
    .join("\n");
  const resetCreate = spec.fields
    .map((f) => `      set_${f.name}(${defaultExpr(f)});`)
    .join("\n");
  const payload = spec.fields
    .map((f) => `      ${f.name}: ${parseExpr(f)},`)
    .join("\n");

  return `import { ${coreImports} } from "@strut/core";
import { ${uiImports} } from "@strut/ui-web";
import { Sheet } from "@strut/ui-web/overlays";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";
import { apiRequest, resolveErrorMessage } from "../../lib/api-client";
import { useT } from "../../lib/preferences";

export function ${pascal}FormSheet({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: ${pascal} | null;
}) {
  const { t } = useT();
  const { toast } = useToast();
  const qc = useQueryClient();
${stateHooks}
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
${resetEdit}
    } else {
${resetCreate}
    }
  }, [open, editing]);

  const mut = useMutation({
    mutationFn: (body: unknown) =>
      editing
        ? apiRequest(\`/api/${s}/\${editing.id}\`, { method: "PATCH", body: JSON.stringify(body) })
        : apiRequest("/api/${s}", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["${s}"] });
      toast({ title: t(editing ? "common.updated" : "common.created") });
      onOpenChange(false);
    },
    onError: (err) => setError(resolveErrorMessage(err, t)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = Create${pascal}InputSchema.safeParse({
${payload}
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("error.VALIDATION_ERROR"));
      return;
    }
    mut.mutate(parsed.data);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? t("${camel}.edit") : t("${camel}.new")}>
      <form onSubmit={handleSubmit} className="space-y-3">
${spec.fields.map((f) => fieldControl(f, camel, s)).join("\n")}
        {error ? <p className="rounded-xl bg-destructive-soft px-3 py-2 text-xs text-destructive">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button type="submit" disabled={mut.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </Sheet>
  );
}
`;
}

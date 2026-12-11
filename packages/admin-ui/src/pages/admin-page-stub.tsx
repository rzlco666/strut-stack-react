import { createTranslator, REFERENCE_NAV_SPECS } from "@strut/core";
import type {
  AdminPageComponent,
  AdminPageKey,
  AdminPageProps,
} from "../types";
import { AdminPageFrame } from "./admin-page-frame";

const stubTranslator = createTranslator("en");

export function createStubAdminPageComponent(
  key: AdminPageKey,
): AdminPageComponent {
  const spec = REFERENCE_NAV_SPECS.find((item) => item.key === key);
  const title = spec ? stubTranslator(spec.labelKey) : key;
  const badgeLabel = spec?.adminSection ?? "Core";
  return ({ brandName }: AdminPageProps) => (
    <AdminPageFrame
      title={title}
      description={brandName ? `${title} (${brandName})` : title}
      badgeLabel={badgeLabel}
    />
  );
}

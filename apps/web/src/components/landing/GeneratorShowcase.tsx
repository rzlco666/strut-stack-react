import { CopyButton } from "@strut/ui-web";
import { useT } from "../../lib/preferences";

const GENERATED_FILES = [
  "packages/core/src/schemas/invoices.ts",
  "packages/db/src/schema/invoices.ts",
  "packages/api/src/modules/invoices/domain/invoices.port.ts",
  "packages/api/src/modules/invoices/application/invoices.service.ts",
  "packages/api/src/modules/invoices/infrastructure/invoices.memory.ts",
  "packages/api/src/modules/invoices/infrastructure/invoices.drizzle.ts",
  "packages/api/src/modules/invoices/presentation/invoices.routes.ts",
  "packages/api/src/modules/invoices/index.ts",
  "packages/api/src/__tests__/invoices.generated.test.ts",
  "apps/web/src/components/invoices/InvoicesFormSheet.tsx",
  "apps/web/src/pages/InvoicesPage.tsx",
] as const;

const WIRED_MARKERS = [
  "@strut:gen:core-exports",
  "@strut:gen:permissions",
  "@strut:gen:i18n-en",
  "@strut:gen:i18n-id",
  "@strut:gen:db-schema",
  "@strut:gen:api-modules",
  "@strut:gen:web-routes",
  "@strut:gen:web-nav",
] as const;

const COMMAND = "bun run gen:crud invoices";

export function GeneratorShowcase() {
  const { t } = useT();

  return (
    <section
      id="generator"
      className="bg-primary-bg py-20 text-primary-fg md:py-28"
    >
      <div className="mx-auto max-w-[1200px] px-4">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <h2 className="text-[clamp(2rem,4vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em]">
              {t("landing.pillar3Title")}
            </h2>
            <p className="max-w-[50ch] text-[17px] leading-7 opacity-80">
              {t("landing.pillar3Body")}
            </p>
            <div className="flex items-center justify-between gap-3 rounded-control border border-primary-fg/20 bg-primary-fg/10 px-4 py-2.5">
              <code className="truncate font-mono text-body">$ {COMMAND}</code>
              <CopyButton value={COMMAND} label="Copy" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-card border border-primary-fg/15 bg-primary-fg/5 p-5">
              <h3 className="text-body font-semibold">11 generated files</h3>
              <ul className="mt-3 space-y-1.5 font-mono text-meta opacity-80">
                {GENERATED_FILES.map((file) => (
                  <li key={file} className="truncate">
                    {file}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-card border border-primary-fg/15 bg-primary-fg/5 p-5">
              <h3 className="text-body font-semibold">8 auto-wired markers</h3>
              <ul className="mt-3 space-y-1.5 font-mono text-meta opacity-80">
                {WIRED_MARKERS.map((marker) => (
                  <li key={marker} className="truncate">
                    {marker}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

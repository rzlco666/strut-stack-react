import { Button } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";
import { WorkspacePreviewPane } from "./WorkspacePreviewPane";

export function WorkspaceShowcase() {
  const { t } = useT();

  return (
    <section
      id="workspace"
      className="mx-auto max-w-[1200px] border-t border-border-hairline px-4 py-20 md:py-28"
    >
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <h2 className="text-[clamp(2rem,4vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-text-primary">
            {t("landing.pillar1Title")}
          </h2>
          <p className="max-w-[52ch] text-[17px] leading-7 text-text-secondary">
            {t("landing.pillar1Body")}
          </p>
          <div className="pt-2">
            <Link to="/dashboard/data">
              <Button variant="secondary" size="md">
                {t("landing.exploreData")}
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="overflow-hidden tactile-card">
            <WorkspacePreviewPane mode="table" />
          </div>
        </div>
      </div>
    </section>
  );
}

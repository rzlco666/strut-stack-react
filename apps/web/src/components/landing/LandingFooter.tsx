import { Button, StrutLogo } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";

export function LandingFooter({ appName }: { appName: string }) {
  const { t } = useT();
  return (
    <footer className="mt-12 border-t border-border-hairline bg-surface-elevated/40">
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-border-hairline pb-10 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              {appName}
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              {t("landing.heroSubtitle")}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/dashboard">
              <Button variant="primary" size="md" pill>
                {t("landing.openDashboard")}
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="md" pill>
                {t("nav.signIn")}
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-xs text-text-muted">
          <div className="flex items-center gap-2">
            <StrutLogo size={16} className="text-text-primary" />
            <span>{appName}</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-text-primary">
              {t("nav.overview")}
            </Link>
            <Link to="/dashboard/data" className="hover:text-text-primary">
              {t("nav.records")}
            </Link>
            <Link
              to="/dashboard/design-system"
              className="hover:text-text-primary"
            >
              {t("landing.designSystem")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

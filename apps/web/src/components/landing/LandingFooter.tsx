import { Button, StrutLogo } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useT } from "../../lib/preferences";

export function LandingFooter({
  appName,
  isAuthenticated = false,
}: {
  appName: string;
  isAuthenticated?: boolean;
}) {
  const { t } = useT();
  return (
    <footer className="border-t border-border-hairline bg-surface">
      <div className="mx-auto max-w-[1200px] px-4 py-12">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-border-hairline pb-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-normal tracking-[-0.02em] text-text-primary">
              {appName}
            </h2>
            <p className="mt-1 max-w-[54ch] text-body text-text-secondary">
              {t("landing.heroSubtitle")}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {!isAuthenticated ? (
              <Link to="/login">
                <Button variant="secondary" size="md">
                  {t("nav.signIn")}
                </Button>
              </Link>
            ) : null}
            <Link to="/dashboard">
              <Button variant="primary" size="md">
                {t("landing.openDashboard")}
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-body text-text-muted">
          <div className="flex items-center gap-2">
            <StrutLogo size={16} className="text-text-primary" />
            <span className="font-medium text-text-primary">{appName}</span>
          </div>
          <div className="flex items-center gap-6">
            <Link
              to="/dashboard"
              className="transition-colors hover:text-text-primary"
            >
              {t("nav.overview")}
            </Link>
            <Link
              to="/dashboard/data"
              className="transition-colors hover:text-text-primary"
            >
              {t("nav.records")}
            </Link>
            <Link
              to="/dashboard/design-system"
              className="transition-colors hover:text-text-primary"
            >
              {t("landing.designSystem")}
            </Link>
            {!isAuthenticated ? (
              <Link
                to="/login"
                className="transition-colors hover:text-text-primary"
              >
                {t("nav.signIn")}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}

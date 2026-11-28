import { Magnifier, Moon, Sun } from "@gravity-ui/icons";
import { Button, Kbd, StrutLogo } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { usePreferences, useT } from "../../lib/preferences";

export interface LandingNavbarProps {
  appName: string;
  onOpenPalette: () => void;
}

export function LandingNavbar({ appName, onOpenPalette }: LandingNavbarProps) {
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const { t } = useT();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <header className="sticky top-0 z-40 px-4 pt-4">
      <div className="mx-auto flex h-12 max-w-5xl items-center justify-between rounded-full glass-toolbar px-3 pl-4">
        <Link to="/" className="flex items-center gap-2">
          <StrutLogo size={20} className="text-text-primary" />
          <span className="text-sm font-semibold tracking-tight text-text-primary">
            {appName}
          </span>
          <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-accent-foreground">
            Pro
          </span>
        </Link>

        <nav
          aria-label="Main"
          className="hidden items-center gap-5 text-[13px] font-medium text-text-muted md:flex"
        >
          <a
            href="#showcase"
            className="transition-colors hover:text-text-primary"
          >
            {t("nav.workspace")}
          </a>
          <a
            href="#components"
            className="transition-colors hover:text-text-primary"
          >
            {t("landing.designSystem")}
          </a>
          <Link
            to="/dashboard/data"
            className="transition-colors hover:text-text-primary"
          >
            {t("nav.records")}
          </Link>
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label={t("common.search")}
            className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
          >
            <Magnifier className="h-3.5 w-3.5" />
            <Kbd className="hidden sm:inline-flex">⌘K</Kbd>
          </button>
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label="Toggle theme"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
          >
            {isDark ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "id" : "en")}
            className="hidden h-8 items-center rounded-full px-2.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary sm:inline-flex"
          >
            {locale.toUpperCase()}
          </button>
          <Link to="/dashboard">
            <Button variant="primary" size="sm" pill>
              {t("landing.openDashboard")}
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

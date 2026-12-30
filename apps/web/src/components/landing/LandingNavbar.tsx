import {
  Bars,
  Database,
  Globe,
  Layers,
  Magnifier,
  Moon,
  Palette,
  Shield,
  Sun,
} from "@gravity-ui/icons";
import { Button, DropdownMenu, Kbd, StrutLogo } from "@strut/ui-web";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { usePreferences, useT } from "../../lib/preferences";

export interface LandingNavbarProps {
  appName: string;
  isAuthenticated?: boolean;
  onOpenPalette: () => void;
}

export function LandingNavbar({
  appName,
  isAuthenticated = false,
  onOpenPalette,
}: LandingNavbarProps) {
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const { t } = useT();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const navLinks = [
    {
      href: "#workspace",
      label: t("landing.navWorkspace"),
      icon: <Layers className="h-3.5 w-3.5" />,
    },
    {
      href: "#rbac",
      label: t("landing.navRbac"),
      icon: <Shield className="h-3.5 w-3.5" />,
    },
    {
      href: "#generator",
      label: t("landing.navGenerator"),
      icon: <Database className="h-3.5 w-3.5" />,
    },
    {
      href: "#components",
      label: t("landing.navComponents"),
      icon: <Palette className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <header
      className={
        scrolled
          ? "sticky top-0 z-40 px-4 pt-3 transition-[padding] duration-200 ease-out-strong"
          : "sticky top-0 z-40 px-4 pt-2 transition-[padding] duration-200 ease-out-strong"
      }
    >
      <div
        className={
          scrolled
            ? "mx-auto flex h-12 max-w-[1200px] items-center justify-between gap-4 rounded-panel glass-toolbar px-4 transition-[background-color,box-shadow] duration-200 ease-out-strong"
            : "mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-2 transition-[background-color,box-shadow] duration-200 ease-out-strong"
        }
      >
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-control bg-primary-bg text-primary-fg">
            <StrutLogo size={15} />
          </span>
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-text-primary">
            {appName}
          </span>
        </Link>

        <nav
          aria-label="Main"
          className="hidden items-center gap-6 text-body font-medium text-text-secondary md:flex"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap transition-colors duration-150 ease-out-strong hover:text-text-primary"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {(() => {
            const shortcut =
              typeof navigator !== "undefined" &&
              /Mac|iPhone|iPad/i.test(navigator.platform)
                ? "⌘K"
                : "Ctrl K";
            return (
              <button
                type="button"
                onClick={onOpenPalette}
                aria-label={`${t("common.search")} ${shortcut}`}
                className="hidden h-8 items-center gap-1.5 rounded-control px-2 text-body text-text-secondary transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary sm:inline-flex"
              >
                <Magnifier className="h-4 w-4" />
                <Kbd>{shortcut}</Kbd>
              </button>
            );
          })()}
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label="Toggle theme"
            className="inline-flex h-8 w-8 items-center justify-center rounded-control text-text-secondary transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary"
          >
            {isDark ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "id" : "en")}
            className="hidden h-8 items-center rounded-control px-2 text-body font-medium text-text-secondary transition-colors duration-150 ease-out-strong hover:bg-surface-secondary hover:text-text-primary sm:inline-flex"
          >
            {locale === "en" ? "EN" : "ID"}
          </button>
          {!isAuthenticated ? (
            <Link
              to="/login"
              className="hidden whitespace-nowrap px-2 text-body font-medium text-text-secondary transition-colors duration-150 ease-out-strong hover:text-text-primary sm:inline-flex"
            >
              {t("nav.signIn")}
            </Link>
          ) : null}
          <Link to="/dashboard">
            <Button variant="primary" size="sm">
              {t("landing.openDashboard")}
            </Button>
          </Link>
          <div className="md:hidden">
            <DropdownMenu
              align="end"
              trigger={
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-control text-text-secondary hover:bg-surface-secondary hover:text-text-primary"
                >
                  <Bars className="h-4 w-4" />
                </button>
              }
              items={[
                ...navLinks.map((item) => ({
                  id: item.href,
                  label: item.label,
                  icon: item.icon,
                  onSelect: () => {
                    window.location.hash = item.href;
                  },
                })),
                {
                  id: "locale",
                  label: locale === "en" ? "Bahasa Indonesia" : "English",
                  icon: <Globe className="h-3.5 w-3.5" />,
                  separatorBefore: true,
                  onSelect: () => setLocale(locale === "en" ? "id" : "en"),
                },
              ]}
            />
          </div>
        </div>
      </div>
    </header>
  );
}

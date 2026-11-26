import {
  AccentPicker,
  AmbientAura,
  Badge,
  BentoCard,
  BentoGrid,
  Button,
  type CommandItem,
  LocaleSwitcher,
  SegmentedControl,
  SpotlightCard,
  StrutLogo,
  TextReveal,
  ThemeSwitcher,
} from "@strut/ui-web";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Database,
  Layers,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { LazyCommandPalette } from "../components/common/LazyCommandPalette";
import { strutHooks } from "../lib/api-client";
import { usePreferences, useT } from "../lib/preferences";

export function LandingPage() {
  const { theme, setTheme, accent, setAccent, locale, setLocale } =
    usePreferences();
  const { t } = useT();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mode, setMode] = useState<"overview" | "table" | "rbac">("overview");
  const [filterDemo, setFilterDemo] = useState("active");
  const { data: settings } = strutHooks.usePublicSettings();

  const appName = settings?.appName ?? t("app.name");
  const heroTitle = settings?.tagline ?? t("landing.heroTitle");

  const commandItems: CommandItem[] = [
    {
      id: "overview",
      label: t("nav.overview"),
      onSelect: () => navigate({ to: "/dashboard" }),
    },
    {
      id: "data",
      label: t("nav.records"),
      onSelect: () => navigate({ to: "/dashboard/data" }),
    },
    {
      id: "ds",
      label: t("nav.designSystem"),
      onSelect: () => navigate({ to: "/dashboard/design-system" }),
    },
    {
      id: "login",
      label: t("nav.signIn"),
      onSelect: () => navigate({ to: "/login" }),
    },
  ];

  return (
    <div className="relative min-h-screen bg-surface text-text-primary">
      <AmbientAura />
      <header className="sticky top-0 z-30 border-b border-border-hairline strut-glass">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5">
              <StrutLogo size={22} className="text-accent" />
              <span className="text-sm font-semibold tracking-tight">
                {appName}
              </span>
            </Link>
            <nav className="hidden md:flex items-center gap-4 text-xs font-medium text-text-muted">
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
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPaletteOpen(true)}
            >
              <Search className="h-3.5 w-3.5 text-text-muted" />
              <span className="hidden sm:inline text-xs text-text-muted">
                Ctrl K
              </span>
            </Button>
            <AccentPicker
              value={accent}
              onChange={setAccent}
              className="hidden sm:inline-flex"
            />
            <ThemeSwitcher value={theme} onChange={setTheme} />
            <LocaleSwitcher value={locale} onChange={setLocale} />
            <Link to="/login">
              <Button size="sm">{t("nav.signIn")}</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20">
        <section className="mx-auto max-w-3xl text-center">
          <Badge tone="accent" className="mb-4">
            <Sparkles className="h-3 w-3" />
            <span>React 19 · TanStack · Hono · Bun</span>
          </Badge>
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
            <TextReveal text={heroTitle} className="justify-center" />
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-text-muted md:text-base">
            {t("landing.heroSubtitle")}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to="/dashboard">
              <Button size="lg">
                {t("landing.openDashboard")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/dashboard/data">
              <Button variant="glass" size="lg">
                {t("landing.exploreData")}
              </Button>
            </Link>
          </div>
          <div className="mt-8 flex justify-center">
            <SegmentedControl
              value={mode}
              onChange={setMode}
              options={[
                { value: "overview", label: t("nav.overview") },
                { value: "table", label: t("nav.records") },
                { value: "rbac", label: t("nav.rbac") },
              ]}
            />
          </div>
        </section>

        <BentoGrid className="mt-14">
          <BentoCard
            span={2}
            icon={<Palette className="h-5 w-5" />}
            title="Semantic token engine"
            description="Five adaptive accents and zero-FOUC light/dark themes."
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-surface/60 p-3">
              <AccentPicker value={accent} onChange={setAccent} />
              <ThemeSwitcher value={theme} onChange={setTheme} />
            </div>
          </BentoCard>
          <SpotlightCard className="flex flex-col justify-between">
            <div>
              <ShieldCheck className="mb-3 h-5 w-5 text-accent" />
              <h3 className="text-base font-semibold">RBAC & groups</h3>
              <p className="mt-1 text-sm text-text-muted">
                Direct roles, inherited group roles, and matrix permissions.
              </p>
            </div>
            <div className="mt-4 flex gap-1.5">
              <Badge tone="success">super_admin</Badge>
              <Badge tone="accent">manager</Badge>
            </div>
          </SpotlightCard>
          <SpotlightCard className="flex flex-col justify-between">
            <div>
              <Database className="mb-3 h-5 w-5 text-accent" />
              <h3 className="text-base font-semibold">URL-synced table</h3>
              <p className="mt-1 text-sm text-text-muted">
                Disjunctive facets, multi-sort, and sanitized CSV export.
              </p>
            </div>
            <div className="mt-4 flex gap-1.5">
              {(["active", "draft", "archived"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterDemo(st)}
                  className="cursor-pointer"
                >
                  <Badge tone={filterDemo === st ? "accent" : "neutral"}>
                    {st}
                  </Badge>
                </button>
              ))}
            </div>
          </SpotlightCard>
          <BentoCard
            span={2}
            icon={<Layers className="h-5 w-5" />}
            title="Clean architecture & zero bloat"
            description="Lazy-loaded modules, strict TypeScript, and 0 hardcoded hex."
          >
            <div className="flex flex-wrap gap-2">
              <Link to="/dashboard/design-system">
                <Button variant="secondary" size="sm">
                  {t("landing.designSystem")}
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  {t("auth.quickDev")}
                </Button>
              </Link>
            </div>
          </BentoCard>
        </BentoGrid>
      </main>
      <LazyCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
        placeholder={t("common.commandPlaceholder")}
      />
    </div>
  );
}

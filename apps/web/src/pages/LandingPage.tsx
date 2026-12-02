import { Database, House, Palette, Person } from "@gravity-ui/icons";
import { Button, type CommandItem, NotchToolbar } from "@strut/ui-web";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LazyCommandPalette } from "../components/common/LazyCommandPalette";
import { BentoFeatures } from "../components/landing/BentoFeatures";
import { ComponentShowcaseGrid } from "../components/landing/ComponentShowcaseGrid";
import { LandingFooter } from "../components/landing/LandingFooter";
import { LandingHero } from "../components/landing/LandingHero";
import { LandingNavbar } from "../components/landing/LandingNavbar";
import { CustomizerDrawer } from "../components/layout/CustomizerDrawer";
import { strutHooks } from "../lib/api-client";
import { useAuthSession } from "../lib/auth-client";
import { useT } from "../lib/preferences";

export function LandingPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const { data: settings } = strutHooks.usePublicSettings();
  const { data: session } = useAuthSession();
  const isAuthenticated = Boolean(session?.user);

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
    ...(isAuthenticated
      ? []
      : [
          {
            id: "login",
            label: t("nav.signIn"),
            onSelect: () => navigate({ to: "/login" }),
          },
        ]),
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-surface pb-20 text-text-primary">
      <LandingNavbar
        appName={appName}
        isAuthenticated={isAuthenticated}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <main>
        <LandingHero title={heroTitle} isAuthenticated={isAuthenticated} />
        <BentoFeatures />
        <ComponentShowcaseGrid />
      </main>
      <LandingFooter appName={appName} isAuthenticated={isAuthenticated} />
      <NotchToolbar
        onOpenSearch={() => setPaletteOpen(true)}
        searchLabel={t("common.search")}
        menuItems={[
          {
            id: "overview",
            label: t("nav.overview"),
            icon: <House className="h-3.5 w-3.5" />,
            onSelect: () => navigate({ to: "/dashboard" }),
          },
          {
            id: "data",
            label: t("nav.records"),
            icon: <Database className="h-3.5 w-3.5" />,
            onSelect: () => navigate({ to: "/dashboard/data" }),
          },
          {
            id: "ds",
            label: t("nav.designSystem"),
            icon: <Palette className="h-3.5 w-3.5" />,
            onSelect: () => navigate({ to: "/dashboard/design-system" }),
          },
          ...(isAuthenticated
            ? []
            : [
                {
                  id: "login",
                  label: t("nav.signIn"),
                  icon: <Person className="h-3.5 w-3.5" />,
                  separatorBefore: true,
                  onSelect: () => navigate({ to: "/login" }),
                },
              ]),
        ]}
        actions={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCustomizerOpen(true)}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>{t("customizer.customize")}</span>
          </Button>
        }
      />
      <CustomizerDrawer
        open={customizerOpen}
        onOpenChange={setCustomizerOpen}
      />
      <LazyCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
        placeholder={t("common.commandPlaceholder")}
      />
    </div>
  );
}

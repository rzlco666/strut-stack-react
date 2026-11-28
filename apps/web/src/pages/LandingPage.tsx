import type { CommandItem } from "@strut/ui-web";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LazyCommandPalette } from "../components/common/LazyCommandPalette";
import { ComponentShowcaseGrid } from "../components/landing/ComponentShowcaseGrid";
import { LandingFooter } from "../components/landing/LandingFooter";
import { LandingHero } from "../components/landing/LandingHero";
import { LandingNavbar } from "../components/landing/LandingNavbar";
import { WorkspaceShowcase } from "../components/landing/WorkspaceShowcase";
import { strutHooks } from "../lib/api-client";
import { useT } from "../lib/preferences";

export function LandingPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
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
    <div className="min-h-screen bg-surface text-text-primary">
      <LandingNavbar
        appName={appName}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <main>
        <LandingHero title={heroTitle} />
        <WorkspaceShowcase />
        <ComponentShowcaseGrid />
      </main>
      <LandingFooter appName={appName} />
      <LazyCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={commandItems}
        placeholder={t("common.commandPlaceholder")}
      />
    </div>
  );
}

import { Sliders } from "@gravity-ui/icons";
import { Button, Spinner, useToast } from "@strut/ui-web";
import { Sheet } from "@strut/ui-web/overlays";
import {
  buildAgentThemePrompt,
  buildCssVariablesExport,
} from "@strut/ui-web/showcase";
import { lazy, Suspense } from "react";
import { usePreferences, useT } from "../../lib/preferences";

const ThemeCustomizerPanel = lazy(() =>
  import("@strut/ui-web/theme-customizer").then((m) => ({
    default: m.ThemeCustomizerPanel,
  })),
);

export interface CustomizerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenNavigationStudio?: () => void;
}

export function CustomizerDrawer({
  open,
  onOpenChange,
  onOpenNavigationStudio,
}: CustomizerDrawerProps) {
  const prefs = usePreferences();
  const { t } = useT();
  const { toast } = useToast();

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: t("customizer.copied"), tone: "success" });
    } catch {
      toast({ title: t("common.errorTitle"), tone: "destructive" });
    }
  };

  const panelLabels = {
    tabAppearance: t("customizer.tabAppearance"),
    tabTypography: t("customizer.tabTypography"),
    tabLayout: t("customizer.tabLayout"),
    theme: t("prefs.theme"),
    preset: t("customizer.preset"),
    accent: t("prefs.accent"),
    glass: t("prefs.glass"),
    refraction: t("customizer.refraction"),
    pressStretch: t("customizer.pressStretch"),
    radius: t("customizer.radius"),
    density: t("customizer.density"),
    fontPairing: t("customizer.fontPairing"),
    language: t("prefs.language"),
    sidebarVariant: t("customizer.sidebarVariant"),
    sidebarSide: t("customizer.sidebarSide"),
    sidebarCollapse: t("customizer.sidebarCollapse"),
    sidebarWidth: t("customizer.sidebarWidth"),
    notchBar: t("customizer.notchBar"),
    copyCss: t("customizer.copyCss"),
    copyAgent: t("customizer.copyAgent"),
    exportJson: t("customizer.exportJson"),
    importJson: t("customizer.importJson"),
    importPlaceholder: t("customizer.importPlaceholder"),
    importApply: t("customizer.importApply"),
    reset: t("customizer.reset"),
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("customizer.title")}
      description={t("customizer.description")}
      size="md"
      backdrop="subtle"
      glass
    >
      {onOpenNavigationStudio ? (
        <div className="mb-4 flex items-center justify-between rounded-control border border-border-hairline bg-surface-elevated px-3 py-2">
          <span className="text-body font-medium text-text-primary">
            {t("navCustom.title")}
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
              onOpenNavigationStudio();
            }}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>{t("common.edit")}</span>
          </Button>
        </div>
      ) : null}
      {open ? (
        <Suspense
          fallback={
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          }
        >
          <ThemeCustomizerPanel
            values={{
              theme: prefs.theme,
              preset: prefs.preset,
              accent: prefs.accent,
              locale: prefs.locale,
              glass: prefs.glass,
              refraction: prefs.refraction,
              pressStretch: prefs.pressStretch,
              radius: prefs.radius,
              density: prefs.density,
              font: prefs.font,
              sidebarVariant: prefs.sidebarVariant,
              sidebarSide: prefs.sidebarSide,
              sidebarCollapsible: prefs.sidebarCollapsible,
              sidebarWidth: prefs.sidebarWidth,
              notchBarEnabled: prefs.notchBarEnabled,
            }}
            onChangeTheme={prefs.setThemeWithOrigin}
            onChangePreset={prefs.setPreset}
            onChangeAccent={prefs.setAccent}
            onChangeLocale={prefs.setLocale}
            onChangeGlass={prefs.setGlass}
            onChangeRefraction={prefs.setRefraction}
            onChangePressStretch={prefs.setPressStretch}
            onChangeRadius={prefs.setRadius}
            onChangeDensity={prefs.setDensity}
            onChangeFont={prefs.setFont}
            onChangeSidebarVariant={prefs.setSidebarVariant}
            onChangeSidebarSide={prefs.setSidebarSide}
            onChangeSidebarCollapsible={prefs.setSidebarCollapsible}
            onChangeSidebarWidth={prefs.setSidebarWidth}
            onChangeNotchBarEnabled={prefs.setNotchBarEnabled}
            onCopyCss={() => copyText(buildCssVariablesExport(prefs))}
            onCopyAgent={() => copyText(buildAgentThemePrompt(prefs))}
            onExportJson={() =>
              copyText(
                JSON.stringify(
                  {
                    theme: prefs.theme,
                    preset: prefs.preset,
                    accent: prefs.accent,
                    glass: prefs.glass,
                    refraction: prefs.refraction,
                    pressStretch: prefs.pressStretch,
                    radius: prefs.radius,
                    density: prefs.density,
                    font: prefs.font,
                    sidebarVariant: prefs.sidebarVariant,
                    sidebarSide: prefs.sidebarSide,
                    sidebarCollapsible: prefs.sidebarCollapsible,
                    sidebarWidth: prefs.sidebarWidth,
                    notchBarEnabled: prefs.notchBarEnabled,
                  },
                  null,
                  2,
                ),
              )
            }
            onImportJson={(raw) => {
              try {
                const parsed = JSON.parse(raw) as Record<string, unknown>;
                prefs.applyPreferencesSnapshot(parsed);
                toast({ title: t("customizer.copied"), tone: "success" });
              } catch {
                toast({ title: t("common.errorTitle"), tone: "destructive" });
              }
            }}
            onReset={() => {
              prefs.resetPreferences();
              toast({ title: t("customizer.resetDone") });
            }}
            labels={panelLabels}
          />
        </Suspense>
      ) : null}
    </Sheet>
  );
}

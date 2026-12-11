import type { ShowcaseDemoPreferences } from "@strut/ui-web/showcase/demos";
import { ComponentsWorkbench } from "@strut/ui-web/showcase/demos";
import { usePreferences } from "../../lib/preferences";

export function ComponentsWorkbenchHost({
  section,
}: {
  section?: string | undefined;
}) {
  const prefs = usePreferences();
  const preferences: ShowcaseDemoPreferences = {
    theme: prefs.theme,
    setThemeWithOrigin: prefs.setThemeWithOrigin,
    accent: prefs.accent,
    setAccent: prefs.setAccent,
    glass: prefs.glass,
    setGlass: prefs.setGlass,
    locale: prefs.locale,
    setLocale: prefs.setLocale,
  };
  return <ComponentsWorkbench preferences={preferences} section={section} />;
}

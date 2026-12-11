import type { FontPairing } from "@strut/tokens";

const loadedPairings = new Set<FontPairing>(["geist"]);
let displayFontsLoaded = false;

/** Marketing/login `font-display` face (Instrument Serif); not needed on dashboard shell. */
export async function loadDisplayFonts(): Promise<void> {
  if (displayFontsLoaded) return;
  displayFontsLoaded = true;
  await Promise.all([
    import("@fontsource/instrument-serif/400.css"),
    import("@fontsource/instrument-serif/400-italic.css"),
  ]);
}

export async function loadFontPairing(pairing: FontPairing): Promise<void> {
  if (loadedPairings.has(pairing)) return;
  loadedPairings.add(pairing);

  if (pairing === "editorial") {
    await Promise.all([
      import("@fontsource-variable/inter"),
      import("@fontsource-variable/source-serif-4"),
      import("@fontsource-variable/jetbrains-mono"),
    ]);
  } else if (pairing === "geometric") {
    await import("@fontsource-variable/outfit");
  } else if (pairing === "technical") {
    await Promise.all([
      import("@fontsource-variable/inter-tight"),
      import("@fontsource-variable/jetbrains-mono"),
    ]);
  }
}

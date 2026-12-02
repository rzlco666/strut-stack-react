import type { FontPairing } from "@strut/tokens";

const loadedPairings = new Set<FontPairing>(["geist"]);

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

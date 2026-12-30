import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface Oklch {
  L: number;
  C: number;
  h: number;
  alpha: number;
}

function parseOklch(raw: string): Oklch | null {
  const m = raw
    .trim()
    .match(
      /^oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+))?\s*\)$/,
    );
  if (!m) return null;
  return {
    L: Number(m[1]),
    C: Number(m[2]),
    h: Number(m[3]),
    alpha: m[4] !== undefined ? Number(m[4]) : 1,
  };
}

function blendLinear(
  fg: { r: number; g: number; b: number },
  bg: { r: number; g: number; b: number },
  alpha: number,
) {
  return {
    r: fg.r * alpha + bg.r * (1 - alpha),
    g: fg.g * alpha + bg.g * (1 - alpha),
    b: fg.b * alpha + bg.b * (1 - alpha),
  };
}

function oklchToLinearSrgb({ L, C, h }: Oklch): {
  r: number;
  g: number;
  b: number;
} {
  const rad = (h * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return {
    r: clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}

function contrastRatio(fg: Oklch, bg: Oklch): number {
  const l1 = relativeLuminance(oklchToLinearSrgb(fg));
  const l2 = relativeLuminance(oklchToLinearSrgb(bg));
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function extractVars(css: string, selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  const blockRe = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = blockRe.exec(css); m !== null; m = blockRe.exec(css)) {
    const selectors = (m[1] ?? "").split(",").map((s) => s.trim());
    if (!selectors.includes(selector)) continue;
    const body = m[2] ?? "";
    const varRe = /(--strut-[a-z0-9-]+)\s*:\s*([^;]+);/g;
    for (let vm = varRe.exec(body); vm !== null; vm = varRe.exec(body)) {
      const key = vm[1];
      const val = vm[2];
      if (key && val) out[key] = val.trim();
    }
  }
  return out;
}

const PRESETS = [
  "default",
  "flexoki",
  "stone",
  "pastel",
  "monochrome",
] as const;
const MODES = ["light", "dark"] as const;
const ACCENTS = [
  "blue",
  "graphite",
  "indigo",
  "emerald",
  "orange",
  "coral",
  "sage",
  "amber",
  "lavender",
  "sky",
  "rose",
] as const;

const TEXT_SURFACE_PAIRS: readonly (readonly [string, string, number])[] = [
  ["--strut-text-primary", "--strut-surface", 4.5],
  ["--strut-text-primary", "--strut-surface-elevated", 4.5],
  ["--strut-text-primary", "--strut-surface-secondary", 4.5],
  ["--strut-text-primary", "--strut-field", 4.5],
  ["--strut-text-secondary", "--strut-surface", 4.5],
  ["--strut-text-secondary", "--strut-surface-elevated", 4.5],
  ["--strut-text-secondary", "--strut-surface-secondary", 4.5],
  ["--strut-text-secondary", "--strut-field", 4.5],
  ["--strut-text-muted", "--strut-surface", 4.5],
  ["--strut-text-muted", "--strut-surface-elevated", 4.5],
  ["--strut-text-muted", "--strut-surface-secondary", 4.5],
  ["--strut-text-muted", "--strut-field", 4.5],
  ["--strut-text-muted", "--strut-overlay", 4.5],
  ["--strut-primary-fg", "--strut-primary-bg", 4.5],
  ["--strut-accent-foreground", "--strut-accent", 4.5],
  ["--strut-accent-foreground", "--strut-accent-hover", 4.5],
  // WCAG 1.4.11 non-text contrast (>= 3.0:1) for control borders, focus ring & UI icons
  ["--strut-border-control", "--strut-surface", 3.0],
  ["--strut-border-control", "--strut-surface-elevated", 3.0],
  ["--strut-border-control", "--strut-field", 3.0],
  ["--strut-accent", "--strut-surface", 3.0],
  ["--strut-accent", "--strut-surface-elevated", 3.0],
  ["--strut-accent", "--strut-field", 3.0],
  ["--strut-text-muted", "--strut-surface-tertiary", 3.0],
  // Badge tone pairs (WCAG AA text >= 4.5:1)
  ["--strut-text-secondary", "--strut-surface-secondary", 4.5],
  ["--strut-text-primary", "--strut-accent-soft", 4.5],
  ["--strut-success", "--strut-success-soft", 4.5],
  ["--strut-warning", "--strut-warning-soft", 4.5],
  ["--strut-destructive", "--strut-destructive-soft", 4.5],
];

function resolveThemeVars(
  css: string,
  mode: (typeof MODES)[number],
  preset: (typeof PRESETS)[number],
  accent: (typeof ACCENTS)[number],
): Record<string, string> {
  const modeVars = {
    ...extractVars(css, ":root"),
    ...extractVars(css, `[data-theme="${mode}"]`),
  };
  const presetVars =
    preset === "default"
      ? {}
      : {
          ...extractVars(css, `[data-preset="${preset}"]`),
          ...(mode === "dark"
            ? extractVars(css, `[data-theme="dark"][data-preset="${preset}"]`)
            : {}),
        };
  const accentVars = {
    ...extractVars(css, `[data-accent="${accent}"]`),
    ...(mode === "dark"
      ? extractVars(css, `[data-theme="dark"][data-accent="${accent}"]`)
      : {}),
  };
  return { ...modeVars, ...presetVars, ...accentVars };
}

function checkThemeCombo(
  css: string,
  mode: (typeof MODES)[number],
  preset: (typeof PRESETS)[number],
  accent: (typeof ACCENTS)[number],
): string[] {
  const vars = resolveThemeVars(css, mode, preset, accent);
  const failures: string[] = [];
  for (const [fgKey, bgKey, minRatio] of TEXT_SURFACE_PAIRS) {
    const fgRaw = vars[fgKey];
    const bgRaw = vars[bgKey];
    expect(fgRaw).toBeDefined();
    expect(bgRaw).toBeDefined();
    const fg = parseOklch(fgRaw ?? "");
    const bg = parseOklch(bgRaw ?? "");
    if (!(fg && bg)) {
      failures.push(
        `${preset}/${mode}/${accent}: non-OKLCH ${fgKey}=${fgRaw} ${bgKey}=${bgRaw}`,
      );
      continue;
    }
    let ratio: number;
    if (bg.alpha < 1) {
      const surface = parseOklch(vars["--strut-surface"] ?? "");
      if (!surface) {
        failures.push(
          `${preset}/${mode}/${accent}: missing --strut-surface to blend ${bgKey}`,
        );
        continue;
      }
      const blended = blendLinear(
        oklchToLinearSrgb(bg),
        oklchToLinearSrgb(surface),
        bg.alpha,
      );
      const l1 = relativeLuminance(oklchToLinearSrgb(fg));
      const l2 = relativeLuminance(blended);
      ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    } else {
      ratio = contrastRatio(fg, bg);
    }
    if (ratio < minRatio) {
      failures.push(
        `${preset}/${mode}/${accent}: ${fgKey} on ${bgKey} = ${ratio.toFixed(2)}:1 (< ${minRatio}:1)`,
      );
    }
  }
  return failures;
}

describe("tokens.css WCAG AA contrast matrix", () => {
  const css = readFileSync(
    resolve(import.meta.dir, "..", "tokens.css"),
    "utf8",
  );

  test("all 5 presets x 2 modes x 11 accents meet WCAG AA (>= 4.5:1)", () => {
    const failures = MODES.flatMap((mode) =>
      PRESETS.flatMap((preset) =>
        ACCENTS.flatMap((accent) => checkThemeCombo(css, mode, preset, accent)),
      ),
    );
    expect(failures).toEqual([]);
  });

  const assertTokenContrast = (
    label: string,
    fgToken: string,
    bgToken: string,
  ) => {
    for (const mode of MODES) {
      const vars = resolveThemeVars(css, mode, "default", "blue");
      const fg = parseOklch(vars[fgToken] ?? "");
      const bg = parseOklch(vars[bgToken] ?? "");
      expect(fg, `${fgToken} in ${mode}`).not.toBeNull();
      expect(bg, `${bgToken} in ${mode}`).not.toBeNull();
      const ratio = contrastRatio(fg as Oklch, bg as Oklch);
      console.log(
        `[contrast:gate3] ${label} (${mode}): ${fgToken} on ${bgToken} = ${ratio.toFixed(2)}:1`,
      );
      expect(
        ratio,
        `${label} (${mode}): ${fgToken} on ${bgToken} must be >= 3.0:1`,
      ).toBeGreaterThanOrEqual(3.0);
    }
  };

  test("Gate 3 control borders (TagInput, FileDropzone, Slider, RangeSlider) resolve to >= 3.0:1 in light and dark", () => {
    const uiRoot = resolve(import.meta.dir, "../../../ui-web/src");
    const controls: { name: string; file: string; bgToken: string }[] = [
      {
        name: "TagInput",
        file: "showcase/effects/TagInput.tsx",
        bgToken: "--strut-field",
      },
      {
        name: "FileDropzone",
        file: "showcase/effects/FileDropzone.tsx",
        bgToken: "--strut-field",
      },
      {
        name: "Slider thumb",
        file: "showcase/primitives/Slider.tsx",
        bgToken: "--strut-surface-elevated",
      },
      {
        name: "RangeSlider thumb",
        file: "showcase/effects/RangeSlider.tsx",
        bgToken: "--strut-surface-elevated",
      },
    ];

    for (const ctrl of controls) {
      const src = readFileSync(resolve(uiRoot, ctrl.file), "utf8");
      const borderMatches = [...src.matchAll(/border-(border-[a-z-]+)/g)];
      expect(borderMatches.length, ctrl.name).toBeGreaterThan(0);
      for (const m of borderMatches) {
        assertTokenContrast(
          `${ctrl.name} border`,
          `--strut-${m[1]}`,
          ctrl.bgToken,
        );
      }
      if (!ctrl.file.includes("Slider.tsx")) continue;
      const ringMatches = [
        ...src.matchAll(/outline-\[var\((--strut-[a-z-]+)\)\]/g),
      ];
      expect(ringMatches.length, ctrl.name).toBeGreaterThan(0);
      for (const rm of ringMatches) {
        assertTokenContrast(
          `${ctrl.name} focus-ring`,
          rm[1] ?? "",
          "--strut-surface",
        );
      }
    }
  });
});

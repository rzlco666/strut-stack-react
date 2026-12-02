import type { FontPairing } from "./colors";

export const typography = {
  display: '"Instrument Serif", Georgia, "Times New Roman", serif',
  sans: '"Geist Variable", "Geist", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  mono: '"Geist Mono Variable", "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace',
  pairings: {
    geist: {
      sans: '"Geist Variable", "Geist", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
      display: '"Instrument Serif", Georgia, "Times New Roman", serif',
      mono: '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace',
    },
    editorial: {
      sans: '"Inter Variable", "Inter", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
      display: '"Source Serif 4 Variable", "Source Serif 4", Georgia, serif',
      mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace',
    },
    geometric: {
      sans: '"Outfit Variable", "Outfit", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
      display: '"Outfit Variable", "Outfit", system-ui, sans-serif',
      mono: '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace',
    },
    technical: {
      sans: '"Inter Tight Variable", "Inter Tight", "Inter", system-ui, sans-serif',
      display: '"Inter Tight Variable", "Inter Tight", system-ui, sans-serif',
      mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace',
    },
  } satisfies Record<
    FontPairing,
    { sans: string; display: string; mono: string }
  >,
  tracking: {
    display: "-0.03em",
    normal: "0em",
  },
  scale: {
    meta: { size: "12px", lineHeight: "16px" },
    body: { size: "13px", lineHeight: "20px" },
    title: { size: "16px", lineHeight: "24px" },
    section: { size: "20px", lineHeight: "28px" },
    page: { size: "28px", lineHeight: "34px" },
  },
} as const;

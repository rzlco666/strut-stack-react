export const typography = {
  display: '"Instrument Serif", Georgia, "Times New Roman", serif',
  sans: '"Geist Variable", "Geist", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  mono: '"Geist Mono Variable", "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace',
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

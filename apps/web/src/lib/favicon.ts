function toRgbString(cssColor: string, fallback: string): string {
  if (typeof document === "undefined" || !cssColor) return fallback;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return fallback;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = cssColor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r ?? 0}, ${g ?? 0}, ${b ?? 0})`;
}

export function syncDynamicFavicon(): void {
  if (typeof document === "undefined") return;
  const styles = getComputedStyle(document.documentElement);
  const bg = toRgbString(
    styles.getPropertyValue("--strut-primary-bg").trim(),
    "rgb(24, 24, 27)",
  );
  const fg = toRgbString(
    styles.getPropertyValue("--strut-primary-fg").trim(),
    "rgb(250, 250, 250)",
  );
  const surface = toRgbString(
    styles.getPropertyValue("--strut-surface").trim(),
    "rgb(15, 17, 26)",
  );

  const metaTheme = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (metaTheme) metaTheme.content = surface;

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">',
    `<rect width="256" height="256" rx="56" fill="${bg}"/>`,
    `<g transform="translate(18 18) scale(0.86)" fill="${fg}">`,
    '<polygon points="104,34 232,34 188,78 60,78"/>',
    '<polygon points="86,106 214,106 170,150 42,150"/>',
    '<polygon points="68,178 196,178 152,222 24,222"/>',
    "</g></svg>",
  ].join("");

  const href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    document.head.appendChild(link);
  }
  link.href = href;
}

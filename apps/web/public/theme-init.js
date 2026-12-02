try {
  const r = document.documentElement;
  const g = (k) => localStorage.getItem(k);
  const t = g("strut-theme-v2");
  const d =
    t === "light"
      ? false
      : t === "system"
        ? matchMedia("(prefers-color-scheme:dark)").matches
        : true;
  r.setAttribute("data-theme", d ? "dark" : "light");
  const p = g("strut-preset");
  if (p) r.setAttribute("data-preset", p);
  const a = g("strut-accent");
  if (a) r.setAttribute("data-accent", a);
  const l = g("strut-locale");
  if (l === "id" || l === "en") r.lang = l;
  const gl = g("strut-glass");
  if (gl) r.setAttribute("data-glass", gl);
  const rf = g("strut-refraction");
  if (rf === "false") r.setAttribute("data-refraction", "off");
  const st = g("strut-stretch");
  if (st === "false") r.setAttribute("data-stretch", "off");
  const rd = g("strut-radius");
  if (rd) r.setAttribute("data-radius", rd);
  const dn = g("strut-density");
  if (dn) r.setAttribute("data-density", dn);
  const fn = g("strut-font");
  if (fn) r.setAttribute("data-font", fn);
} catch {}

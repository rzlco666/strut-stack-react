export function slugToPascal(slug: string): string {
  return slug
    .split("-")
    .map((p) => (p[0] ? p[0].toUpperCase() + p.slice(1) : ""))
    .join("");
}

export function slugToCamel(slug: string): string {
  const p = slugToPascal(slug);
  return p[0] ? p[0].toLowerCase() + p.slice(1) : p;
}

export function slugToSnake(slug: string): string {
  return slug.replace(/-/g, "_");
}

export function slugToTitle(slug: string): string {
  return slug
    .split("-")
    .map((p) => (p[0] ? p[0].toUpperCase() + p.slice(1) : ""))
    .join(" ");
}

export function camelToSnake(name: string): string {
  return name.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
}

export function camelToLabel(name: string): string {
  const spaced = name.replace(/([A-Z])/g, " $1").trim();
  return spaced[0] ? spaced[0].toUpperCase() + spaced.slice(1) : spaced;
}

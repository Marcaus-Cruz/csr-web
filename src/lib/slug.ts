export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
}

export function reviewSlug(restaurant: string, sandwich: string, suffix?: string): string {
  const base = [slugify(restaurant), slugify(sandwich)].filter(Boolean).join("-") || "review";
  return suffix ? `${base}-${suffix}` : base;
}

export function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 7);
}

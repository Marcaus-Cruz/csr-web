const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Dec 12" this year, "Dec 12, 2025" otherwise. */
export function formatDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  return d.getUTCFullYear() === now.getUTCFullYear() ? short.format(d) : long.format(d);
}

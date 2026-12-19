import { CORE_KEYS, type ReviewInput, type StoredCategory } from "./review.ts";
import { slugify } from "./slug.ts";

export const round1 = (n: number) => Math.round(n * 10) / 10;

const average = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;

/**
 * Turns form categories into stored categories with scores.
 * - category score = average of its ratings
 * - OG score = average of the core categories (chicken, sauce, bun) that were rated
 * - alt score = average of every rated category, extras included
 * Scores are rounded to one decimal at the end, not along the way.
 */
export function scoreReview(categories: ReviewInput["categories"]) {
  const scored = categories.map((cat) => {
    const key = slugify(cat.label) || "extra";
    const raw = average(cat.ratings.map((r) => r.value));
    return { key, raw, core: CORE_KEYS.includes(key), cat };
  });

  const core = scored.filter((c) => c.core);
  const ogRaw = average((core.length ? core : scored).map((c) => c.raw));
  const altRaw = average(scored.map((c) => c.raw));

  const stored: StoredCategory[] = scored.map(({ key, raw, core, cat }) => ({
    key,
    label: cat.label,
    core,
    score: round1(raw),
    ratings: cat.ratings.map((r) => ({ label: r.label, value: r.value, emoji: r.emoji })),
  }));

  return { categories: stored, ogScore: round1(ogRaw), altScore: round1(altRaw) };
}

/** Ten-chicken meter used in the caption: full chickens, then a chick for a half. */
export function chickenMeter(score: number): string {
  const full = Math.floor(score);
  const rest = score - full;
  const half = rest >= 0.25 && rest < 0.85;
  const extra = rest >= 0.85 ? 1 : 0;
  return `${"\u{1F414}".repeat(Math.min(10, full + extra))}${half ? "\u{1F425}" : ""}/${"\u{1F414}".repeat(10)}`;
}

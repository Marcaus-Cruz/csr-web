import type { ReviewRow } from "./database.types";
import { chickenMeter } from "./score";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Builds the plain-text caption the review page copies, in the original CSR post format. */
export function formatCaption(
  review: Pick<
    ReviewRow,
    "sandwich" | "restaurant" | "intro" | "remarks" | "categories" | "og_score" | "alt_score" | "hashtags"
  >,
  hitlist: string[] = [],
): string {
  const blocks: string[] = [];
  blocks.push(`Sandie: ${review.sandwich}\nLocation: ${review.restaurant}`);
  if (review.intro) blocks.push(review.intro);

  const section = (title: string, cats: ReviewRow["categories"], label: string, score: number) => {
    if (!cats.length) return;
    const lines = [title];
    for (const cat of cats) {
      lines.push(`${cat.label.toUpperCase()}: ${fmt(cat.score)}`);
      for (const r of cat.ratings) {
        lines.push(`/- ${r.label}: ${fmt(r.value)}/10${r.emoji ? ` -> ${r.emoji}` : ""}`);
      }
    }
    lines.push(`${label}: ${fmt(score)}/10`, chickenMeter(score));
    blocks.push(lines.join("\n"));
  };

  const core = review.categories.filter((c) => c.core);
  const extras = review.categories.filter((c) => !c.core);
  section("My Review:", core.length ? core : review.categories, "OG RATING", review.og_score);
  if (core.length) section("EXTRAS:", extras, "ALTERNATE RATING", review.alt_score);

  if (review.remarks) blocks.push(review.remarks);
  if (hitlist.length) {
    blocks.push(
      `Here's my current hit list (in no particular order):\n${hitlist.map((h) => `- ${h}`).join("\n")}\n\nPlease suggest Sandies to try and I'll try to get to them as soon as I can!`,
    );
  }
  if (review.hashtags.length) blocks.push(review.hashtags.map((t) => `#${t}`).join(" "));
  return blocks.join("\n\n");
}

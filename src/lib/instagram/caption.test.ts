import { describe, expect, it } from "vitest";
import { formatCaption } from "../caption";
import { scoreReview } from "../score";
import { instagramCaption } from "./caption";
import { INSTAGRAM_LIMITS } from "./constants";

const { categories, ogScore, altScore } = scoreReview([{ label: "Chicken", ratings: [{ label: "Crunch", value: 9, emoji: "" }] }]);
const review = (overrides: Partial<Parameters<typeof instagramCaption>[0]> = {}) => ({
  sandwich: "Classic",
  restaurant: "Popeyes",
  intro: "Finally.",
  remarks: "Would go back.",
  categories,
  og_score: ogScore,
  alt_score: altScore,
  hashtags: ["chickiesandy", "searchforthebestchickiesandyinamerica"],
  ...overrides,
});

describe("instagramCaption", () => {
  it("is the normal caption when it fits", () => {
    expect(instagramCaption(review(), ["JoJo"])).toBe(formatCaption(review(), ["JoJo"]));
  });

  it("drops the hitlist before cutting the review", () => {
    const longHitlist = Array.from({ length: 200 }, (_, i) => `Spot number ${i}`);
    expect(instagramCaption(review(), longHitlist)).toBe(formatCaption(review(), []));
  });

  it("shortens a very long review but keeps the hashtags", () => {
    const text = instagramCaption(review({ remarks: "crunchy ".repeat(600) }));
    expect(text.length).toBeLessThanOrEqual(INSTAGRAM_LIMITS.MAX_CAPTION_CHARACTERS);
    expect(text).toContain("…");
    expect(text.endsWith("#chickiesandy #searchforthebestchickiesandyinamerica")).toBe(true);
  });

  it("keeps at most 30 hashtags", () => {
    const hashtags = Array.from({ length: 20 }, (_, i) => `tag${i}`);
    const text = instagramCaption(review({ intro: Array.from({ length: 15 }, (_, i) => `#intro${i}`).join(" "), hashtags }));
    expect(text.match(/#\w+/g)).toHaveLength(INSTAGRAM_LIMITS.MAX_HASHTAGS);
  });
});

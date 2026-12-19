import { describe, expect, it } from "vitest";
import { formatCaption } from "./caption";
import { scoreReview } from "./score";

describe("formatCaption", () => {
  it("matches the original post format", () => {
    const { categories, ogScore, altScore } = scoreReview([
      { label: "Chicken", ratings: [{ label: "Crunch", value: 9, emoji: "🔥" }] },
      { label: "Pickles", ratings: [{ label: "Crunch", value: 7, emoji: "" }] },
    ]);
    const text = formatCaption(
      {
        sandwich: "Classic",
        restaurant: "Popeyes",
        intro: "Finally.",
        remarks: "Would go back.",
        categories,
        og_score: ogScore,
        alt_score: altScore,
        hashtags: ["chickiesandy"],
      },
      ["Howlin' Ray's"],
    );
    expect(text).toBe(
      [
        "Sandie: Classic\nLocation: Popeyes",
        "Finally.",
        `My Review:\nCHICKEN: 9\n/- Crunch: 9/10 -> 🔥\nOG RATING: 9/10\n${"🐔".repeat(9)}/${"🐔".repeat(10)}`,
        `EXTRAS:\nPICKLES: 7\n/- Crunch: 7/10\nALTERNATE RATING: 8/10\n${"🐔".repeat(8)}/${"🐔".repeat(10)}`,
        "Would go back.",
        "Here's my current hit list (in no particular order):\n- Howlin' Ray's\n\nPlease suggest Sandies to try and I'll try to get to them as soon as I can!",
        "#chickiesandy",
      ].join("\n\n"),
    );
  });
});

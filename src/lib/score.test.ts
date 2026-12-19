import { describe, expect, it } from "vitest";
import { chickenMeter, scoreReview } from "./score";

const cat = (label: string, ...values: number[]) => ({
  label,
  ratings: values.map((value, i) => ({ label: `r${i}`, value, emoji: "" })),
});

describe("scoreReview", () => {
  it("averages ratings per category, core categories for OG and all for alt", () => {
    const result = scoreReview([cat("Chicken", 9.5, 8.5, 9), cat("Sauce", 7.5, 9, 9), cat("Bun", 8.5, 8.5), cat("Pickles", 8, 7)]);
    expect(result.categories.map((c) => [c.key, c.core, c.score])).toEqual([
      ["chicken", true, 9],
      ["sauce", true, 8.5],
      ["bun", true, 8.5],
      ["pickles", false, 7.5],
    ]);
    expect(result.ogScore).toBe(8.7);
    expect(result.altScore).toBe(8.4);
  });

  it("rounds only at the end", () => {
    // Category averages 8.333 and 8.333; rounding early would give 8.3 either way, but
    // 7.25 + 8.25 shows the difference: (7.25 + 8.25) / 2 = 7.75 -> 7.8
    const result = scoreReview([cat("Chicken", 7, 7.5), cat("Sauce", 8, 8.5)]);
    expect(result.ogScore).toBe(7.8);
  });

  it("falls back to all categories when no core category was rated", () => {
    const result = scoreReview([cat("Fries", 6), cat("Slaw", 9)]);
    expect(result.ogScore).toBe(7.5);
    expect(result.categories.every((c) => !c.core)).toBe(true);
  });
});

describe("chickenMeter", () => {
  it("shows full chickens, a chick for a half, out of ten", () => {
    expect(chickenMeter(8.5)).toBe(`${"🐔".repeat(8)}🐥/${"🐔".repeat(10)}`);
    expect(chickenMeter(7)).toBe(`${"🐔".repeat(7)}/${"🐔".repeat(10)}`);
    expect(chickenMeter(10)).toBe(`${"🐔".repeat(10)}/${"🐔".repeat(10)}`);
  });
});

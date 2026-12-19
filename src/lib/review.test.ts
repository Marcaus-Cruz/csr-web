import { describe, expect, it } from "vitest";
import { parseReviewForm } from "./form";
import { reviewInput } from "./review";
import { reviewSlug, slugify } from "./slug";
import { safeNext } from "./redirect";

function form(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

describe("parseReviewForm + reviewInput", () => {
  it("reads nested category fields and skips blank rows", () => {
    const parsed = parseReviewForm(
      form({
        restaurant: " Popeyes ",
        sandwich: "Classic",
        "cat.0.label": "Chicken",
        "cat.0.r.0.label": "Crunch",
        "cat.0.r.0.value": "9.5",
        "cat.0.r.1.label": "  ",
        "cat.0.r.1.value": "2",
        "cat.1.label": "",
        "cat.1.r.0.label": "Orphan",
        "cat.1.r.0.value": "3",
        hashtags: "#Spicy, nashville_hot",
      }),
    );
    expect(parsed.categories).toEqual([{ label: "Chicken", ratings: [{ label: "Crunch", value: 9.5, emoji: "" }] }]);
    const valid = reviewInput.parse(parsed);
    expect(valid.restaurant).toBe("Popeyes");
    expect(valid.hashtags).toEqual(["spicy", "nashville_hot"]);
  });

  it("rejects scores outside 0 to 10 or off the half-point steps", () => {
    const base = { restaurant: "A", sandwich: "B", categories: [] as unknown[] };
    const withValue = (value: number) => ({
      ...base,
      categories: [{ label: "Chicken", ratings: [{ label: "Crunch", value }] }],
    });
    expect(reviewInput.safeParse(withValue(11)).success).toBe(false);
    expect(reviewInput.safeParse(withValue(-1)).success).toBe(false);
    expect(reviewInput.safeParse(withValue(7.3)).success).toBe(false);
    expect(reviewInput.safeParse(withValue(7.5)).success).toBe(true);
    expect(reviewInput.safeParse(base).success).toBe(false);
  });
});

describe("slugs and redirects", () => {
  it("makes readable slugs", () => {
    expect(slugify("Hattie B's Hot Chicken")).toBe("hattie-b-s-hot-chicken");
    expect(slugify("Café & Co.")).toBe("cafe-and-co");
    expect(reviewSlug("Popeyes", "Classic Chicken Sandwich")).toBe("popeyes-classic-chicken-sandwich");
    expect(reviewSlug("!!!", "???")).toBe("review");
  });

  it("only follows same-site next paths", () => {
    expect(safeNext("/hitlist")).toBe("/hitlist");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext(null, "/me")).toBe("/me");
  });
});

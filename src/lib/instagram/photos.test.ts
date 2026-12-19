import { describe, expect, it } from "vitest";
import { reviewPhotoPaths } from "./photos";

describe("reviewPhotoPaths", () => {
  it("uses every photo, in order, when the review has several", () => {
    expect(reviewPhotoPaths({ photo_path: "u/a.jpg", photos: ["u/a.jpg", "u/b.jpg"] })).toEqual(["u/a.jpg", "u/b.jpg"]);
  });

  it("falls back to the single photo on older reviews", () => {
    expect(reviewPhotoPaths({ photo_path: "u/a.jpg", photos: [] })).toEqual(["u/a.jpg"]);
    expect(reviewPhotoPaths({ photo_path: "u/a.jpg" })).toEqual(["u/a.jpg"]);
  });

  it("is empty when the review has no photo", () => {
    expect(reviewPhotoPaths({ photo_path: null })).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { centerCrop, clampAspectRatio } from "./crop";

describe("clampAspectRatio", () => {
  it("keeps ratios Instagram accepts", () => {
    expect(clampAspectRatio(1)).toBe(1);
    expect(clampAspectRatio(1.5)).toBe(1.5);
  });

  it("limits tall photos to 4:5 and wide ones to 1.91:1", () => {
    expect(clampAspectRatio(9 / 16)).toBe(0.8);
    expect(clampAspectRatio(3)).toBe(1.91);
  });
});

describe("centerCrop", () => {
  it("leaves a photo alone when it already has the shape", () => {
    expect(centerCrop(1080, 1080, 1)).toEqual({ left: 0, top: 0, width: 1080, height: 1080 });
  });

  it("trims the top and bottom of a tall phone photo", () => {
    expect(centerCrop(1080, 1920, 0.8)).toEqual({ left: 0, top: 285, width: 1080, height: 1350 });
  });

  it("trims the sides of a wide photo", () => {
    expect(centerCrop(2000, 1000, 1)).toEqual({ left: 500, top: 0, width: 1000, height: 1000 });
  });
});

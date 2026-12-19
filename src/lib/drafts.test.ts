import { describe, expect, it } from "vitest";
import {
  PHOTO_STAGES,
  draftInput,
  draftPhotoPath,
  draftTitle,
  formCategories,
  orderPhotoPaths,
  photoStageOf,
  readDraftForm,
} from "./drafts";
import { CORE_CATEGORIES } from "./review";

const USER_ID = "b5852733-496f-4c4b-8f4d-6e2d9060fea6";
const DRAFT_ID = "0e3c3c7e-2f1b-4a4f-9a9e-3d6c1c7b9b10";

describe("photo stages", () => {
  it("names a draft photo by stage and time, and reads the stage back", () => {
    const path = draftPhotoPath(USER_ID, DRAFT_ID, PHOTO_STAGES.inside, 1766170000000);
    expect(path).toBe(`${USER_ID}/${DRAFT_ID}/inside-1766170000000.jpg`);
    expect(photoStageOf(path)).toBe(PHOTO_STAGES.inside);
  });

  it("has no stage for photos from before stages, or odd names", () => {
    expect(photoStageOf(`${USER_ID}/${DRAFT_ID}-1.jpg`)).toBeNull();
    expect(photoStageOf(`${USER_ID}/${DRAFT_ID}/lunch-1766170000000.jpg`)).toBeNull();
    expect(photoStageOf(`${USER_ID}/${DRAFT_ID}/inside-1766170000000.png`)).toBeNull();
  });

  it("orders photos by stage, then by time, with unknown names last", () => {
    const folder = `${USER_ID}/${DRAFT_ID}`;
    const ordered = orderPhotoPaths([
      `${folder}/reaction-1766170000003.jpg`,
      `${USER_ID}/old-1.jpg`,
      `${folder}/inside-1766170000002.jpg`,
      `${folder}/presentation-1766170000005.jpg`,
      `${folder}/presentation-1766170000001.jpg`,
    ]);
    expect(ordered).toEqual([
      `${folder}/presentation-1766170000001.jpg`,
      `${folder}/presentation-1766170000005.jpg`,
      `${folder}/inside-1766170000002.jpg`,
      `${folder}/reaction-1766170000003.jpg`,
      `${USER_ID}/old-1.jpg`,
    ]);
  });
});

describe("draft form", () => {
  it("accepts a half-finished form", () => {
    const parsed = draftInput.parse({ restaurant: "Dave's", step: 1 });
    expect(parsed).toMatchObject({ restaurant: "Dave's", sandwich: "", step: 1, form: { intro: "", categories: [] } });
  });

  it("falls back to an empty form when the stored one is unreadable", () => {
    expect(readDraftForm({ categories: "nope" })).toEqual({ intro: "", remarks: "", hashtags: "", categories: [] });
    expect(readDraftForm(null).categories).toEqual([]);
  });

  it("starts a new review with the core categories at 5", () => {
    const categories = formCategories();
    expect(categories.map((category) => category.label)).toEqual(CORE_CATEGORIES.map((core) => core.label));
    expect(categories.every((category) => category.isCore)).toBe(true);
    expect(categories[0]!.ratings).toEqual(
      CORE_CATEGORIES[0].ratings.map((label) => ({ label, value: 5, isLabelFixed: true })),
    );
  });

  it("restores saved scores, added ratings and extras", () => {
    const categories = formCategories([
      { label: "Chicken", ratings: [{ label: "Crunch", value: 9 }, { label: "Juiciness", value: 7.5 }, { label: "Seasoning", value: 6 }, { label: "Size", value: 8 }] },
      { label: "Sauce", ratings: [] },
      { label: "Bun", ratings: [{ label: "Texture", value: 4 }] },
      { label: "Pickles", ratings: [{ label: "Crunch", value: 10 }] },
    ]);
    expect(categories[0]!.ratings.map((rating) => [rating.label, rating.value, rating.isLabelFixed])).toEqual([
      ["Crunch", 9, true],
      ["Juiciness", 7.5, true],
      ["Seasoning", 6, true],
      ["Size", 8, false],
    ]);
    expect(categories[1]!.ratings.every((rating) => rating.value === 5)).toBe(true);
    expect(categories[2]!.ratings.map((rating) => rating.value)).toEqual([4, 5]);
    expect(categories[3]).toEqual({ label: "Pickles", isCore: false, ratings: [{ label: "Crunch", value: 10, isLabelFixed: false }] });
  });

  it("titles a draft with what it has so far", () => {
    expect(draftTitle({ restaurant: "Dave's", sandwich: "Hot #1" })).toBe("Hot #1 at Dave's");
    expect(draftTitle({ restaurant: "Dave's", sandwich: " " })).toBe("Dave's");
    expect(draftTitle({ restaurant: "", sandwich: "" })).toBe("Untitled review");
  });
});

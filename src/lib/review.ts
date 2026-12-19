import { z } from "astro/zod";

/** The three categories that make up the OG rating. Anything else is an extra. */
export const CORE_CATEGORIES = [
  { key: "chicken", label: "Chicken", ratings: ["Crunch", "Juiciness", "Seasoning"] },
  { key: "sauce", label: "Sauce", ratings: ["Spiciness", "Amount", "Taste"] },
  { key: "bun", label: "Bun", ratings: ["Texture", "Taste"] },
] as const;

export const CORE_KEYS: readonly string[] = CORE_CATEGORIES.map((c) => c.key);

/** Most photos one review can carry. Matches the check on reviews.photos. */
export const MAX_PHOTOS = 10;

export const DEFAULT_HASHTAGS = ["chickiesandy", "searchforthebestchickiesandyinamerica"] as const;

const text = (max: number) => z.string().trim().max(max);

export const ratingInput = z.object({
  label: text(40).min(1),
  value: z.number().min(0).max(10).multipleOf(0.5),
  emoji: text(16).default(""),
});

export const categoryInput = z.object({
  label: text(40).min(1),
  ratings: z.array(ratingInput).min(1).max(12),
});

/** What the create form sends. Scores are never accepted from the client. */
export const reviewInput = z.object({
  restaurant: text(80).min(1, "Add the restaurant"),
  sandwich: text(80).min(1, "Add the sandwich"),
  intro: text(2000).default(""),
  remarks: text(4000).default(""),
  categories: z
    .array(categoryInput)
    .min(1, "Rate at least one category")
    .max(12)
    .refine(
      (cats) => new Set(cats.map((c) => c.label.toLowerCase())).size === cats.length,
      "Category names must be different",
    ),
  hashtags: z
    .array(
      z
        .string()
        .trim()
        .transform((t) => t.replace(/^#+/, "").toLowerCase())
        .pipe(z.string().regex(/^[a-z0-9_]{1,50}$/, "Hashtags can use letters, numbers and _")),
    )
    .max(15)
    .default([]),
});

export type ReviewInput = z.infer<typeof reviewInput>;

export type StoredRating = { label: string; value: number; emoji: string };
export type StoredCategory = {
  key: string;
  label: string;
  core: boolean;
  score: number;
  ratings: StoredRating[];
};

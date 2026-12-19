import { z } from "astro/zod";
import type { DraftRow } from "./database.types";
import { CORE_CATEGORIES, MAX_PHOTOS } from "./review";
import { PHOTO_BUCKET, type Supabase } from "./supabase";

/** The moments a review asks for a photo, in the order they come up. */
export const PHOTO_STAGES = Object.freeze({
  presentation: "presentation",
  inside: "inside",
  reaction: "reaction",
} as const);

export type PhotoStage = (typeof PHOTO_STAGES)[keyof typeof PHOTO_STAGES];

export const PHOTO_STAGE_ORDER: readonly PhotoStage[] = Object.freeze([
  PHOTO_STAGES.presentation,
  PHOTO_STAGES.inside,
  PHOTO_STAGES.reaction,
]);

export const PHOTO_STAGE_TEXT: Readonly<Record<PhotoStage, { label: string; prompt: string }>> = Object.freeze({
  [PHOTO_STAGES.presentation]: Object.freeze({
    label: "First look",
    prompt: "How it showed up, before the first bite.",
  }),
  [PHOTO_STAGES.inside]: Object.freeze({
    label: "The inside",
    prompt: "Cut it open or take a bite. Show the crunch and the sauce.",
  }),
  [PHOTO_STAGES.reaction]: Object.freeze({
    label: "Reaction",
    prompt: "Your face, the empty wrapper, whatever sums it up.",
  }),
});

/** Draft photo files are named <stage>-<unix ms>.jpg so a folder listing sorts by stage, then by time taken. */
const DRAFT_PHOTO_TYPE = "image/jpeg";
const DRAFT_PHOTO_EXTENSION = "jpg";
const DRAFT_PHOTO_NAME = new RegExp(`^(${PHOTO_STAGE_ORDER.join("|")})-(\\d{13})\\.${DRAFT_PHOTO_EXTENSION}$`);
export const MAX_DRAFT_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_DRAFTS_LISTED = 20;

export const isPhotoStage = (value: unknown): value is PhotoStage =>
  typeof value === "string" && (PHOTO_STAGE_ORDER as readonly string[]).includes(value);

export const draftFolder = (userId: string, draftId: string) => `${userId}/${draftId}`;

export const draftPhotoPath = (userId: string, draftId: string, stage: PhotoStage, takenAt = Date.now()) =>
  `${draftFolder(userId, draftId)}/${stage}-${takenAt}.${DRAFT_PHOTO_EXTENSION}`;

/** The stage a stored photo was taken at, read from its file name. Photos from before stages have none. */
export function photoStageOf(path: string): PhotoStage | null {
  const fileName = path.split("/").pop() ?? "";
  const match = DRAFT_PHOTO_NAME.exec(fileName);
  if (!match) return null;
  return match[1] as PhotoStage;
}

/** Puts photo paths in review order: by stage, then oldest first. Unknown names go last, in their given order. */
export function orderPhotoPaths(paths: readonly string[]): string[] {
  const rankOf = (path: string) => {
    const stage = photoStageOf(path);
    return stage ? PHOTO_STAGE_ORDER.indexOf(stage) : PHOTO_STAGE_ORDER.length;
  };
  return [...paths].sort((first, second) => rankOf(first) - rankOf(second) || first.localeCompare(second));
}

export type DraftPhoto = { path: string; stage: PhotoStage };

// --- What the review form autosaves. Lenient: blanks are fine until you post. ---

const draftText = (max: number) => z.string().max(max).default("");

export const draftRatingInput = z.object({
  label: draftText(40),
  value: z.number().min(0).max(10).multipleOf(0.5).catch(5),
});

export const draftCategoryInput = z.object({
  label: draftText(40),
  ratings: z.array(draftRatingInput).max(12).default([]),
});

export const draftFormInput = z.object({
  intro: draftText(2000),
  remarks: draftText(4000),
  hashtags: draftText(400),
  categories: z.array(draftCategoryInput).max(12).default([]),
});

export const draftInput = z.object({
  restaurant: draftText(80),
  sandwich: draftText(80),
  step: z.number().int().min(0).max(9).default(0),
  form: draftFormInput.prefault({}),
});

export type DraftForm = z.infer<typeof draftFormInput>;
export type DraftInput = z.infer<typeof draftInput>;

/** A stored form that no longer matches the schema comes back empty rather than breaking the page. */
export function readDraftForm(stored: unknown): DraftForm {
  const parsed = draftFormInput.safeParse(stored ?? {});
  if (parsed.success) return parsed.data;
  return draftFormInput.parse({});
}

// --- Data access. RLS keeps every call to the signed-in owner. ---

export async function getDraft(supabase: Supabase, id: string): Promise<DraftRow | null> {
  const isUuid = z.uuid().safeParse(id).success;
  if (!isUuid) return null;
  const { data, error } = await supabase.from("review_drafts").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function listDrafts(supabase: Supabase, userId: string): Promise<DraftRow[]> {
  const { data, error } = await supabase
    .from("review_drafts")
    .select("*")
    .eq("author_id", userId)
    .order("updated_at", { ascending: false })
    .limit(MAX_DRAFTS_LISTED);
  if (error) throw error;
  return data ?? [];
}

export async function listDraftPhotos(supabase: Supabase, userId: string, draftId: string): Promise<DraftPhoto[]> {
  const folder = draftFolder(userId, draftId);
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).list(folder, { limit: 100 });
  if (error) throw error;
  const paths = (data ?? []).filter((file) => photoStageOf(file.name)).map((file) => `${folder}/${file.name}`);
  return orderPhotoPaths(paths).map((path) => ({ path, stage: photoStageOf(path)! }));
}

export type UploadResult = { path: string } | { error: string; status: number };

export async function addDraftPhoto(
  supabase: Supabase,
  userId: string,
  draftId: string,
  stage: PhotoStage,
  photo: Blob,
): Promise<UploadResult> {
  if (photo.size > MAX_DRAFT_PHOTO_BYTES) return { error: "Each photo must be under 5 MB", status: 413 };
  const existing = await listDraftPhotos(supabase, userId, draftId);
  if (existing.length >= MAX_PHOTOS) return { error: `A review can hold up to ${MAX_PHOTOS} photos`, status: 400 };
  const path = draftPhotoPath(userId, draftId, stage);
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, photo, { contentType: DRAFT_PHOTO_TYPE, upsert: false });
  if (error) return { error: "Couldn't upload that photo. Try again.", status: 500 };
  return { path };
}

/** Deletes a draft and its photos. Used when you throw a draft away, not when you post it. */
export async function deleteDraft(supabase: Supabase, userId: string, draftId: string): Promise<void> {
  const draft = await getDraft(supabase, draftId);
  if (!draft) return;
  const photos = await listDraftPhotos(supabase, userId, draftId);
  if (photos.length) await supabase.storage.from(PHOTO_BUCKET).remove(photos.map((photo) => photo.path));
  await supabase.from("review_drafts").delete().eq("id", draftId);
}

// --- Turning a saved form back into the rating cards the form renders. ---

export const DEFAULT_RATING_VALUE = 5;

export type FormRating = { label: string; value: number; isLabelFixed: boolean };
export type FormCategory = { label: string; isCore: boolean; ratings: FormRating[] };

/**
 * The rating cards for the form: the core categories first with their fixed ratings
 * (keeping saved scores), then any ratings and extras the draft added.
 */
export function formCategories(saved: DraftForm["categories"] = []): FormCategory[] {
  const coreCategories = CORE_CATEGORIES.map((core, categoryIndex): FormCategory => {
    const savedRatings = saved[categoryIndex]?.ratings ?? [];
    const fixedRatings = core.ratings.map((label, ratingIndex) => ({
      label,
      value: savedRatings[ratingIndex]?.value ?? DEFAULT_RATING_VALUE,
      isLabelFixed: true,
    }));
    const addedRatings = savedRatings.slice(core.ratings.length).map((rating) => ({ ...rating, isLabelFixed: false }));
    return { label: core.label, isCore: true, ratings: [...fixedRatings, ...addedRatings] };
  });
  const extraCategories = saved.slice(CORE_CATEGORIES.length).map(
    (extra): FormCategory => ({
      label: extra.label,
      isCore: false,
      ratings: extra.ratings.map((rating) => ({ ...rating, isLabelFixed: false })),
    }),
  );
  return [...coreCategories, ...extraCategories];
}

/** How a draft is named in lists: what you have so far. */
export function draftTitle(draft: Pick<DraftRow, "restaurant" | "sandwich">): string {
  const sandwich = draft.sandwich.trim();
  const restaurant = draft.restaurant.trim();
  if (sandwich && restaurant) return `${sandwich} at ${restaurant}`;
  return sandwich || restaurant || "Untitled review";
}

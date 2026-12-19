import sharp from "sharp";
import type { ReviewRow } from "../database.types";
import { PHOTO_BUCKET, photoUrl, type Supabase } from "../supabase";
import { INSTAGRAM_LIMITS } from "./constants";
import { centerCrop, clampAspectRatio } from "./crop";
import { InstagramError } from "./api";

/** Folder, inside the user's own photo folder, for the short-lived JPEG copies Instagram downloads. */
const STAGING_FOLDER = "instagram";

/**
 * A review's photos in display order. The one place that knows how reviews store photos:
 * `photos` (multi-photo reviews, photos[0] is the cover) or, on older rows, the single `photo_path`.
 */
export function reviewPhotoPaths(review: Pick<ReviewRow, "photo_path"> & { photos?: string[] | null }): string[] {
  if (review.photos?.length) return review.photos;
  return review.photo_path ? [review.photo_path] : [];
}

export interface StagedPhotos {
  urls: string[];
  paths: string[];
}

async function orientedImage(input: ArrayBuffer): Promise<{ data: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(Buffer.from(input)).rotate().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/**
 * Instagram only takes public JPEGs between 4:5 and 1.91:1, and crops a carousel to its first photo's shape.
 * So every photo is turned into a JPEG cropped to the first photo's (allowed) shape and uploaded to a
 * staging folder. Call removeStagedPhotos once Instagram has published.
 */
export async function stageInstagramPhotos(supabase: Supabase, userId: string, paths: string[]): Promise<StagedPhotos> {
  const selected = paths.slice(0, INSTAGRAM_LIMITS.MAX_CAROUSEL_ITEMS);
  const runId = crypto.randomUUID();
  const staged: StagedPhotos = { urls: [], paths: [] };
  let targetRatio: number | null = null;

  try {
    for (const [index, path] of selected.entries()) {
      const source = photoUrl(supabase, path);
      const response = source ? await fetch(source) : null;
      if (!response?.ok) throw new InstagramError("Couldn't read one of the review's photos.");

      const image = await orientedImage(await response.arrayBuffer());
      targetRatio ??= clampAspectRatio(image.width / image.height);
      const crop = centerCrop(image.width, image.height, targetRatio);
      const jpeg = await sharp(image.data)
        .extract(crop)
        .resize({ width: Math.min(crop.width, INSTAGRAM_LIMITS.MAX_PHOTO_WIDTH), withoutEnlargement: true })
        .jpeg({ quality: INSTAGRAM_LIMITS.JPEG_QUALITY, mozjpeg: true })
        .toBuffer();

      const stagedPath = `${userId}/${STAGING_FOLDER}/${runId}/${index + 1}.jpg`;
      const { error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(stagedPath, jpeg, { contentType: "image/jpeg", upsert: false });
      if (error) throw new InstagramError("Couldn't prepare the photos for Instagram.");
      staged.paths.push(stagedPath);
      staged.urls.push(photoUrl(supabase, stagedPath)!);
    }
  } catch (error) {
    await removeStagedPhotos(supabase, staged);
    throw error;
  }
  return staged;
}

export async function removeStagedPhotos(supabase: Supabase, staged: StagedPhotos): Promise<void> {
  if (staged.paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(staged.paths);
}

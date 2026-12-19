import type { APIRoute } from "astro";
import { getDraft, listDraftPhotos } from "@/lib/drafts";
import { parseReviewForm } from "@/lib/form";
import { DEFAULT_HASHTAGS, MAX_PHOTOS, reviewInput } from "@/lib/review";
import { scoreReview } from "@/lib/score";
import { randomSuffix, reviewSlug } from "@/lib/slug";
import { PHOTO_BUCKET } from "@/lib/supabase";

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const FIELD_NAMES = Object.freeze({ draft: "draft", photo: "photo", hit: "hit" });

export const POST: APIRoute = async ({ locals, request }) => {
  const { supabase, user } = locals;
  const wantsJson = request.headers.get("Accept")?.includes("application/json");
  const fail = (message: string, status = 400) =>
    wantsJson
      ? Response.json({ error: message }, { status })
      : new Response(null, { status: 303, headers: { Location: `/new?error=${encodeURIComponent(message)}` } });

  if (!user) return fail("Sign in first", 401);

  const form = await request.formData();
  const parsed = reviewInput.safeParse(parseReviewForm(form));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form and try again");
  const input = parsed.data;

  // Posting a draft: its photos are already uploaded, in stage order, and the review takes the draft's id.
  const draft = await getDraft(supabase, String(form.get(FIELD_NAMES.draft) ?? ""));
  const draftPhotos = draft ? await listDraftPhotos(supabase, user.id, draft.id) : [];

  const photos = form.getAll(FIELD_NAMES.photo).filter((photo): photo is File => photo instanceof File && photo.size > 0);
  if (draftPhotos.length + photos.length > MAX_PHOTOS) return fail(`Add up to ${MAX_PHOTOS} photos`);
  if (photos.some((photo) => !PHOTO_TYPES[photo.type])) return fail("Photos must be JPEG, PNG or WebP");
  if (photos.some((photo) => photo.size > MAX_PHOTO_BYTES)) return fail("Each photo must be under 5 MB");

  const { categories, ogScore, altScore } = scoreReview(input.categories);
  const hashtags = [...new Set([...input.hashtags, ...DEFAULT_HASHTAGS])];
  const id = draft?.id ?? crypto.randomUUID();

  const uploadedPaths = photos.map((photo, index) => `${user.id}/${id}-${index + 1}.${PHOTO_TYPES[photo.type]}`);
  const photoPaths = [...draftPhotos.map((photo) => photo.path), ...uploadedPaths];
  // Only this request's uploads are undone on failure; a draft keeps its photos so you can try again.
  const removePhotos = async () => {
    if (uploadedPaths.length) await supabase.storage.from(PHOTO_BUCKET).remove(uploadedPaths);
  };
  const uploads = await Promise.all(
    photos.map((photo, index) =>
      supabase.storage.from(PHOTO_BUCKET).upload(uploadedPaths[index]!, photo, { contentType: photo.type, upsert: false }),
    ),
  );
  if (uploads.some((upload) => upload.error)) {
    await removePhotos();
    return fail("Couldn't upload the photos. Try fewer or smaller ones.", 500);
  }

  // Slugs are unique; on a clash (same place and sandwich), add a short suffix and retry.
  let slug = reviewSlug(input.restaurant, input.sandwich);
  for (let attempt = 0; attempt < 4; attempt++) {
    const { error } = await supabase.from("reviews").insert({
      id,
      author_id: user.id,
      slug,
      restaurant: input.restaurant,
      sandwich: input.sandwich,
      intro: input.intro,
      remarks: input.remarks,
      categories,
      og_score: ogScore,
      alt_score: altScore,
      hashtags,
      photo_path: photoPaths[0] ?? null,
      photos: photoPaths,
    });
    if (!error) break;
    if (error.code !== "23505" || attempt === 3) {
      await removePhotos();
      return fail("Couldn't save the review. Try again.", 500);
    }
    slug = reviewSlug(input.restaurant, input.sandwich, randomSuffix());
  }

  // Coming from the hitlist: mark that spot as hit and link it to this review.
  const hitFromForm = form.get(FIELD_NAMES.hit);
  const hitId = typeof hitFromForm === "string" && hitFromForm ? hitFromForm : draft?.hitlist_item_id;
  if (hitId) {
    await supabase
      .from("hitlist_items")
      .update({ hit_at: new Date().toISOString(), review_id: id })
      .eq("id", hitId)
      .eq("user_id", user.id);
  }

  // The draft is now the review. Its photos belong to the review, so only the row goes.
  if (draft) await supabase.from("review_drafts").delete().eq("id", draft.id);

  const location = `/r/${slug}`;
  return wantsJson ? Response.json({ location }) : new Response(null, { status: 303, headers: { Location: location } });
};

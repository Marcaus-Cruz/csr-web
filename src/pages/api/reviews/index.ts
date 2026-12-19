import type { APIRoute } from "astro";
import { parseReviewForm } from "@/lib/form";
import { DEFAULT_HASHTAGS, reviewInput } from "@/lib/review";
import { scoreReview } from "@/lib/score";
import { randomSuffix, reviewSlug } from "@/lib/slug";
import { PHOTO_BUCKET } from "@/lib/supabase";

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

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

  const photo = form.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (hasPhoto && !PHOTO_TYPES[photo.type]) return fail("Photos must be JPEG, PNG or WebP");
  if (hasPhoto && photo.size > MAX_PHOTO_BYTES) return fail("Photos must be under 5 MB");

  const { categories, ogScore, altScore } = scoreReview(input.categories);
  const hashtags = [...new Set([...input.hashtags, ...DEFAULT_HASHTAGS])];
  const id = crypto.randomUUID();

  let photoPath: string | null = null;
  if (hasPhoto) {
    photoPath = `${user.id}/${id}.${PHOTO_TYPES[photo.type]}`;
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(photoPath, photo, { contentType: photo.type, upsert: false });
    if (error) return fail("Couldn't upload the photo. Try a smaller one.", 500);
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
      photo_path: photoPath,
    });
    if (!error) break;
    if (error.code !== "23505" || attempt === 3) {
      if (photoPath) await supabase.storage.from(PHOTO_BUCKET).remove([photoPath]);
      return fail("Couldn't save the review. Try again.", 500);
    }
    slug = reviewSlug(input.restaurant, input.sandwich, randomSuffix());
  }

  // Coming from the hitlist: mark that spot as hit and link it to this review.
  const hitId = form.get("hit");
  if (typeof hitId === "string" && hitId) {
    await supabase
      .from("hitlist_items")
      .update({ hit_at: new Date().toISOString(), review_id: id })
      .eq("id", hitId)
      .eq("user_id", user.id);
  }

  const location = `/r/${slug}`;
  return wantsJson ? Response.json({ location }) : new Response(null, { status: 303, headers: { Location: location } });
};

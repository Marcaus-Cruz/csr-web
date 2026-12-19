import type { APIRoute } from "astro";
import { listHitlist } from "@/lib/data";
import { InstagramError, isExpiredTokenError, publishPhotos } from "@/lib/instagram/api";
import { instagramCaption } from "@/lib/instagram/caption";
import { getFreshConnection } from "@/lib/instagram/connection";
import { removeStagedPhotos, reviewPhotoPaths, stageInstagramPhotos, type StagedPhotos } from "@/lib/instagram/photos";

/** Posts one of the signed-in user's reviews to their connected Instagram account. Answers with JSON. */
export const POST: APIRoute = async ({ locals, request }) => {
  const { supabase, user } = locals;
  const fail = (error: string, status = 400, reconnect = false) => Response.json({ error, reconnect }, { status });
  if (!user) return fail("Sign in first", 401);

  const reviewId = String((await request.formData()).get("id") ?? "");
  const { data: review } = await supabase.from("reviews").select("*").eq("id", reviewId).maybeSingle();
  if (!review || review.author_id !== user.id) return fail("You can only post your own reviews.", 403);

  const photoPaths = reviewPhotoPaths(review);
  if (photoPaths.length === 0) return fail("Add a photo to the review first. Instagram posts need at least one.");

  let staged: StagedPhotos | null = null;
  try {
    const connection = await getFreshConnection(supabase, user.id);
    const hitlist = (await listHitlist(supabase, user.id)).filter((item) => !item.hit_at).map((item) => item.name);
    staged = await stageInstagramPhotos(supabase, user.id, photoPaths);
    const post = await publishPhotos({
      instagramUserId: connection.instagram_user_id,
      accessToken: connection.access_token,
      imageUrls: staged.urls,
      caption: instagramCaption(review, hitlist),
    });
    await supabase.from("instagram_posts").insert({
      review_id: review.id,
      user_id: user.id,
      instagram_media_id: post.mediaId,
      permalink: post.permalink,
      photo_count: staged.urls.length,
    });
    return Response.json({ permalink: post.permalink, username: connection.username });
  } catch (error) {
    console.error("Instagram publish failed", error);
    if (isExpiredTokenError(error)) return fail("Your Instagram connection expired. Connect it again.", 401, true);
    if (error instanceof InstagramError) return fail(error.message, 502);
    return fail("Couldn't post to Instagram. Try again.", 500);
  } finally {
    if (staged) await removeStagedPhotos(supabase, staged);
  }
};

import type { HitlistRow, ReviewRow } from "./database.types";
import type { Supabase } from "./supabase";

export type Sort = "top" | "new";
export const PAGE_SIZE = 20;

export type FeedReview = Pick<
  ReviewRow,
  "id" | "slug" | "restaurant" | "sandwich" | "og_score" | "photo_path" | "created_at" | "categories" | "author_id"
> & { author: { display_name: string } | null };

const FEED_COLUMNS =
  "id, slug, restaurant, sandwich, og_score, photo_path, created_at, categories, author_id, author:profiles(display_name)";

/** Strips characters that have meaning in PostgREST filter strings. */
function cleanQuery(q: string): string {
  return q.replace(/[%,()*\\:."']/g, " ").trim().slice(0, 60);
}

export async function listReviews(
  supabase: Supabase,
  opts: { sort?: Sort; q?: string; authorId?: string; page?: number } = {},
): Promise<FeedReview[]> {
  const page = Math.max(0, opts.page ?? 0);
  let query = supabase.from("reviews").select(FEED_COLUMNS);
  if (opts.authorId) query = query.eq("author_id", opts.authorId);
  const q = cleanQuery(opts.q ?? "");
  if (q) query = query.or(`restaurant.ilike.%${q}%,sandwich.ilike.%${q}%`);
  query =
    opts.sort === "new"
      ? query.order("created_at", { ascending: false })
      : query.order("og_score", { ascending: false }).order("created_at", { ascending: false });
  const { data, error } = await query.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (error) throw error;
  return (data ?? []) as FeedReview[];
}

export async function getProfile(supabase: Supabase, id: string) {
  const { data, error } = await supabase.from("profiles").select("id, display_name, avatar_url").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getReview(supabase: Supabase, slug: string) {
  const { data, error } = await supabase
    .from("reviews")
    .select("*, author:profiles(display_name)")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listHitlist(supabase: Supabase, userId: string): Promise<HitlistRow[]> {
  const { data, error } = await supabase
    .from("hitlist_items")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

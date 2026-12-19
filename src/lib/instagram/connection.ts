import type { InstagramConnectionRow } from "../database.types";
import type { Supabase } from "../supabase";
import { InstagramError } from "./api";

export type InstagramAccount = Pick<InstagramConnectionRow, "username" | "instagram_user_id" | "token_expires_at">;

/** The signed-in user's connected account, without its token. RLS hides other users' rows. */
export async function getInstagramAccount(supabase: Supabase, userId: string): Promise<InstagramAccount | null> {
  const { data, error } = await supabase
    .from("instagram_connections")
    .select("username, instagram_user_id, token_expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** The user's saved connection, with its token. Unified Login tokens are set to never expire. */
export async function getConnection(supabase: Supabase, userId: string): Promise<InstagramConnectionRow> {
  const { data: connection, error } = await supabase.from("instagram_connections").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!connection) throw new InstagramError("Connect your Instagram account first.");
  if (connection.token_expires_at && new Date(connection.token_expires_at).getTime() <= Date.now()) {
    throw new InstagramError("Your Instagram connection expired. Connect it again.", 190);
  }
  return connection;
}

/** The newest Instagram post made from a review, if any. Public, so every visitor can follow the link. */
export async function getLatestInstagramPost(supabase: Supabase, reviewId: string) {
  const { data, error } = await supabase
    .from("instagram_posts")
    .select("permalink, created_at")
    .eq("review_id", reviewId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

import type { InstagramConnectionRow } from "../database.types";
import type { Supabase } from "../supabase";
import { InstagramError, refreshToken } from "./api";
import { INSTAGRAM_TIMING } from "./constants";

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

/**
 * The user's token, refreshed when it is at least a day old so it never reaches its 60-day expiry
 * as long as they keep posting.
 */
export async function getFreshConnection(supabase: Supabase, userId: string): Promise<InstagramConnectionRow> {
  const { data: connection, error } = await supabase.from("instagram_connections").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!connection) throw new InstagramError("Connect your Instagram account first.");

  const now = Date.now();
  if (new Date(connection.token_expires_at).getTime() <= now) {
    throw new InstagramError("Your Instagram connection expired. Connect it again.", 190);
  }
  if (now - new Date(connection.token_refreshed_at).getTime() < INSTAGRAM_TIMING.MIN_TOKEN_AGE_FOR_REFRESH_MS) {
    return connection;
  }

  const refreshed = await refreshToken(connection.access_token);
  const update = {
    access_token: refreshed.accessToken,
    token_expires_at: refreshed.expiresAt.toISOString(),
    token_refreshed_at: new Date(now).toISOString(),
  };
  await supabase.from("instagram_connections").update(update).eq("user_id", userId);
  return { ...connection, ...update };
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

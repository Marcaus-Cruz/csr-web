import type { APIRoute } from "astro";
import { INSTAGRAM_NOTICE } from "@/lib/instagram/constants";

/** Forgets the saved Instagram token. The user can also remove the app in Instagram's settings. */
export const POST: APIRoute = async ({ locals, redirect }) => {
  const { supabase, user } = locals;
  if (user) await supabase.from("instagram_connections").delete().eq("user_id", user.id);
  return redirect(`/me?${INSTAGRAM_NOTICE.QUERY_KEY}=${INSTAGRAM_NOTICE.DISCONNECTED}`, 303);
};

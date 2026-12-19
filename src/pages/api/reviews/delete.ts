import type { APIRoute } from "astro";
import { PHOTO_BUCKET } from "@/lib/supabase";

export const POST: APIRoute = async ({ locals, request, redirect }) => {
  const id = String((await request.formData()).get("id") ?? "");
  const { supabase, user } = locals;
  if (!user || !id) return redirect("/", 303);

  // RLS limits both the delete and the photo removal to the signed-in owner.
  const { data } = await supabase.from("reviews").delete().eq("id", id).select("photo_path").maybeSingle();
  if (data?.photo_path) await supabase.storage.from(PHOTO_BUCKET).remove([data.photo_path]);
  return redirect("/me", 303);
};

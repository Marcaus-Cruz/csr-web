import type { APIRoute } from "astro";
import { deleteDraft } from "@/lib/drafts";

/** Throws a draft away, photos and all. Works as a plain form post. */
export const POST: APIRoute = async ({ locals, request, redirect }) => {
  const id = String((await request.formData()).get("id") ?? "");
  const { supabase, user } = locals;
  if (!user || !id) return redirect("/", 303);

  await deleteDraft(supabase, user.id, id);
  return redirect("/me", 303);
};

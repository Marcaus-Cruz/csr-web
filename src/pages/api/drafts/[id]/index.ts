import type { APIRoute } from "astro";
import { draftInput, getDraft } from "@/lib/drafts";

/** Autosave: replaces the draft's fields with what the form holds now. */
export const PUT: APIRoute = async ({ locals, params, request }) => {
  const { supabase, user } = locals;
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const draft = await getDraft(supabase, params.id ?? "");
  if (!draft) return Response.json({ error: "That draft is gone" }, { status: 404 });

  const parsed = draftInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Couldn't read the draft" }, { status: 400 });
  const input = parsed.data;

  const { data, error } = await supabase
    .from("review_drafts")
    .update({ restaurant: input.restaurant, sandwich: input.sandwich, step: input.step, form: input.form })
    .eq("id", draft.id)
    .select("updated_at")
    .single();
  if (error) return Response.json({ error: "Couldn't save the draft" }, { status: 500 });
  return Response.json({ savedAt: data.updated_at });
};

import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { draftInput } from "@/lib/drafts";

const createDraftInput = draftInput.extend({ hitlistItemId: z.uuid().nullable().catch(null).default(null) });

/** Starts a draft. The review form calls this the first time there is something worth keeping. */
export const POST: APIRoute = async ({ locals, request }) => {
  const { supabase, user } = locals;
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const parsed = createDraftInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Couldn't read the draft" }, { status: 400 });
  const input = parsed.data;

  const { data, error } = await supabase
    .from("review_drafts")
    .insert({
      author_id: user.id,
      restaurant: input.restaurant,
      sandwich: input.sandwich,
      step: input.step,
      form: input.form,
      hitlist_item_id: input.hitlistItemId,
    })
    .select("id, updated_at")
    .single();
  if (error) return Response.json({ error: "Couldn't save the draft" }, { status: 500 });
  return Response.json({ id: data.id, savedAt: data.updated_at }, { status: 201 });
};

import type { APIRoute } from "astro";
import { z } from "astro/zod";

const action = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("add"), name: z.string().trim().min(1, "Add a name").max(80) }),
  z.object({ intent: z.literal("hit"), id: z.uuid() }),
  z.object({ intent: z.literal("remove"), id: z.uuid() }),
]);

export const POST: APIRoute = async ({ locals, request, redirect }) => {
  const { supabase, user } = locals;
  if (!user) return redirect("/login?next=/hitlist", 303);

  const parsed = action.safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) return redirect(`/hitlist?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Try again")}`, 303);
  const input = parsed.data;

  let error: { code?: string } | null = null;
  if (input.intent === "add") {
    ({ error } = await supabase.from("hitlist_items").insert({ user_id: user.id, name: input.name }));
    if (error?.code === "23505") return redirect(`/hitlist?error=${encodeURIComponent("That spot is already on your list")}`, 303);
  } else if (input.intent === "hit") {
    ({ error } = await supabase.from("hitlist_items").update({ hit_at: new Date().toISOString() }).eq("id", input.id).eq("user_id", user.id));
  } else {
    ({ error } = await supabase.from("hitlist_items").delete().eq("id", input.id).eq("user_id", user.id));
  }
  if (error) return redirect(`/hitlist?error=${encodeURIComponent("Couldn't save that. Try again.")}`, 303);
  return redirect("/hitlist", 303);
};

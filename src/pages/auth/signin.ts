import type { APIRoute } from "astro";
import { safeNext } from "@/lib/redirect";

export const POST: APIRoute = async ({ locals, url, request, redirect }) => {
  const form = await request.formData();
  const next = safeNext(String(form.get("next") ?? ""), "/");
  const { data, error } = await locals.supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${url.origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return redirect(`/login?error=1&next=${encodeURIComponent(next)}`, 303);
  return redirect(data.url, 303);
};

import type { APIRoute } from "astro";
import { safeNext } from "@/lib/redirect";

export const GET: APIRoute = async ({ locals, url, redirect }) => {
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "/");
  if (!code) return redirect("/login?error=1", 303);
  const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
  if (error) return redirect("/login?error=1", 303);
  return redirect(next, 303);
};

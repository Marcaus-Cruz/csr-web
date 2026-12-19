import { defineMiddleware } from "astro:middleware";
import { createSupabase } from "./lib/supabase";

const PROTECTED = ["/new", "/hitlist", "/me", "/api/"];

export const onRequest = defineMiddleware(async (context, next) => {
  const extraHeaders = new Headers();
  const supabase = createSupabase(context.request, context.cookies, extraHeaders);
  context.locals.supabase = supabase;

  // getClaims verifies the JWT (locally with asymmetric keys), unlike getSession.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const meta = (claims?.user_metadata ?? {}) as Record<string, unknown>;
  context.locals.user = claims?.sub
    ? {
        id: claims.sub,
        email: typeof claims.email === "string" ? claims.email : null,
        name: String(meta["full_name"] ?? meta["name"] ?? claims.email ?? "You"),
      }
    : null;

  const path = context.url.pathname;
  if (!context.locals.user && PROTECTED.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`))) {
    if (path.startsWith("/api/")) {
      return new Response(JSON.stringify({ error: "Sign in first" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    return context.redirect(`/login?next=${encodeURIComponent(path)}`);
  }

  const response = await next();
  extraHeaders.forEach((value, name) => response.headers.set(name, value));
  return response;
});

import type { APIRoute } from "astro";
import { authorizeUrl } from "@/lib/instagram/api";
import { instagramAppConfig, instagramRedirectUri } from "@/lib/instagram/config";
import { INSTAGRAM, INSTAGRAM_NOTICE } from "@/lib/instagram/constants";

/** Sends the user to Meta to pick their Instagram account and approve posting from Chicky Sandie. */
export const GET: APIRoute = ({ cookies, redirect, url }) => {
  const config = instagramAppConfig();
  if (!config) return redirect(`/me?${INSTAGRAM_NOTICE.QUERY_KEY}=${INSTAGRAM_NOTICE.NOT_CONFIGURED}`, 303);

  const state = crypto.randomUUID();
  cookies.set(INSTAGRAM.STATE_COOKIE, state, {
    path: INSTAGRAM.CALLBACK_PATH,
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    maxAge: INSTAGRAM.STATE_MAX_AGE_SECONDS,
  });
  return redirect(authorizeUrl({ appId: config.appId, configId: config.configId, redirectUri: instagramRedirectUri(url), state }), 302);
};

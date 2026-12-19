import { INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET } from "astro:env/server";
import { INSTAGRAM } from "./constants";

export interface InstagramAppConfig {
  appId: string;
  appSecret: string;
}

/** The Meta app's Instagram credentials, or null when they haven't been added to the environment. */
export function instagramAppConfig(): InstagramAppConfig | null {
  return INSTAGRAM_APP_ID && INSTAGRAM_APP_SECRET ? { appId: INSTAGRAM_APP_ID, appSecret: INSTAGRAM_APP_SECRET } : null;
}

/** Must match a redirect URI saved in the Meta app's Business login settings exactly. */
export function instagramRedirectUri(siteUrl: URL): string {
  return new URL(INSTAGRAM.CALLBACK_PATH, siteUrl.origin).href;
}

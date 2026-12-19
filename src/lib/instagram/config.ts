import { META_APP_ID, META_APP_SECRET, META_LOGIN_CONFIG_ID } from "astro:env/server";
import { INSTAGRAM } from "./constants";

export interface InstagramAppConfig {
  appId: string;
  appSecret: string;
  configId: string;
}

/** The Meta app's credentials and Unified Login configuration, or null until all three are in the environment. */
export function instagramAppConfig(): InstagramAppConfig | null {
  return META_APP_ID && META_APP_SECRET && META_LOGIN_CONFIG_ID
    ? { appId: META_APP_ID, appSecret: META_APP_SECRET, configId: META_LOGIN_CONFIG_ID }
    : null;
}

/** Must match a redirect URL saved in the Meta app's Unified Login setup exactly. */
export function instagramRedirectUri(siteUrl: URL): string {
  return new URL(INSTAGRAM.CALLBACK_PATH, siteUrl.origin).href;
}

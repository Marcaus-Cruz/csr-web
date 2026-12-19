import type { APIRoute } from "astro";
import { exchangeCode, getAccount } from "@/lib/instagram/api";
import { instagramAppConfig, instagramRedirectUri } from "@/lib/instagram/config";
import { INSTAGRAM, INSTAGRAM_NOTICE } from "@/lib/instagram/constants";

/** Meta sends the user back here with a one-time code after they approve (or cancel). */
export const GET: APIRoute = async ({ cookies, locals, redirect, url }) => {
  const notice = (value: string) => redirect(`/me?${INSTAGRAM_NOTICE.QUERY_KEY}=${value}`, 303);
  const { supabase, user } = locals;
  const config = instagramAppConfig();
  if (!user) return redirect("/login", 303);
  if (!config) return notice(INSTAGRAM_NOTICE.NOT_CONFIGURED);

  const expectedState = cookies.get(INSTAGRAM.STATE_COOKIE)?.value;
  cookies.delete(INSTAGRAM.STATE_COOKIE, { path: INSTAGRAM.CALLBACK_PATH });
  if (url.searchParams.get("error")) return notice(INSTAGRAM_NOTICE.DENIED);

  const code = url.searchParams.get("code");
  if (!code || !expectedState || url.searchParams.get("state") !== expectedState) return notice(INSTAGRAM_NOTICE.FAILED);

  try {
    const token = await exchangeCode({ ...config, redirectUri: instagramRedirectUri(url), code });
    const account = await getAccount(token.accessToken);
    if (!account) return notice(INSTAGRAM_NOTICE.NO_ACCOUNT);
    const { error } = await supabase.from("instagram_connections").upsert({
      user_id: user.id,
      instagram_user_id: account.instagramUserId,
      username: account.username,
      access_token: token.accessToken,
      token_expires_at: token.expiresAt?.toISOString() ?? null,
    });
    if (error) throw error;
  } catch (error) {
    console.error("Instagram connect failed", error);
    return notice(INSTAGRAM_NOTICE.FAILED);
  }
  return notice(INSTAGRAM_NOTICE.CONNECTED);
};

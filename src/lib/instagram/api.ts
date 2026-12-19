import { CONTAINER_STATUS, INSTAGRAM, INSTAGRAM_TIMING } from "./constants";

/** An error from Instagram, with a message that is safe to show the user. */
export class InstagramError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
    this.name = "InstagramError";
  }
}

/** Instagram error codes that mean the saved token no longer works. */
const EXPIRED_TOKEN_CODES = Object.freeze([190]);

export function isExpiredTokenError(error: unknown): boolean {
  return error instanceof InstagramError && error.code !== undefined && EXPIRED_TOKEN_CODES.includes(error.code);
}

interface GraphErrorBody {
  error?: { message?: string; error_user_msg?: string; code?: number };
  error_message?: string;
}

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & GraphErrorBody;
  if (!response.ok || body.error) {
    const message = body.error?.error_user_msg ?? body.error?.message ?? body.error_message ?? `Instagram returned ${response.status}`;
    throw new InstagramError(message, body.error?.code);
  }
  return body;
}

function graphUrl(path: string, params: Record<string, string>): string {
  const url = new URL(`${INSTAGRAM.GRAPH_HOST}/${INSTAGRAM.API_VERSION}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.href;
}

async function graphPost<T>(path: string, params: Record<string, string>): Promise<T> {
  return readJson<T>(await fetch(`${INSTAGRAM.GRAPH_HOST}/${INSTAGRAM.API_VERSION}/${path}`, { method: "POST", body: new URLSearchParams(params) }));
}

async function graphGet<T>(path: string, params: Record<string, string>): Promise<T> {
  return readJson<T>(await fetch(graphUrl(path, params)));
}

// Sign-in --------------------------------------------------------------------

export function authorizeUrl(appId: string, redirectUri: string, state: string): string {
  const url = new URL(INSTAGRAM.AUTHORIZE_URL);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", INSTAGRAM.SCOPES.join(","));
  url.searchParams.set("state", state);
  url.searchParams.set("enable_fb_login", "false");
  return url.href;
}

export interface LongLivedToken {
  accessToken: string;
  expiresAt: Date;
}

/** Trades the one-time sign-in code for a 60-day token. */
export async function exchangeCode(opts: { appId: string; appSecret: string; redirectUri: string; code: string }): Promise<LongLivedToken> {
  const shortLived = await readJson<{ data?: { access_token: string }[]; access_token?: string }>(
    await fetch(INSTAGRAM.TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        client_id: opts.appId,
        client_secret: opts.appSecret,
        grant_type: "authorization_code",
        redirect_uri: opts.redirectUri,
        code: opts.code.replace(/#_$/, ""),
      }),
    }),
  );
  const shortToken = shortLived.data?.[0]?.access_token ?? shortLived.access_token;
  if (!shortToken) throw new InstagramError("Instagram didn't return a token");

  const url = new URL(`${INSTAGRAM.GRAPH_HOST}/access_token`);
  url.searchParams.set("grant_type", "ig_exchange_token");
  url.searchParams.set("client_secret", opts.appSecret);
  url.searchParams.set("access_token", shortToken);
  return toLongLivedToken(await readJson<{ access_token: string; expires_in: number }>(await fetch(url.href)));
}

/** Extends a long-lived token by another 60 days. */
export async function refreshToken(accessToken: string): Promise<LongLivedToken> {
  const url = new URL(`${INSTAGRAM.GRAPH_HOST}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", accessToken);
  return toLongLivedToken(await readJson<{ access_token: string; expires_in: number }>(await fetch(url.href)));
}

function toLongLivedToken(body: { access_token: string; expires_in: number }): LongLivedToken {
  return { accessToken: body.access_token, expiresAt: new Date(Date.now() + body.expires_in * 1000) };
}

export async function getAccount(accessToken: string): Promise<{ instagramUserId: string; username: string }> {
  const me = await graphGet<{ user_id?: string; id: string; username: string }>("me", {
    fields: "user_id,username",
    access_token: accessToken,
  });
  return { instagramUserId: me.user_id ?? me.id, username: me.username };
}

// Publishing -----------------------------------------------------------------

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitUntilReady(containerId: string, accessToken: string): Promise<void> {
  const deadline = Date.now() + INSTAGRAM_TIMING.STATUS_POLL_TIMEOUT_MS;
  for (;;) {
    const { status_code: status } = await graphGet<{ status_code: string }>(containerId, {
      fields: "status_code",
      access_token: accessToken,
    });
    if (status === CONTAINER_STATUS.FINISHED) return;
    if (status === CONTAINER_STATUS.ERROR || status === CONTAINER_STATUS.EXPIRED) {
      throw new InstagramError("Instagram couldn't process one of the photos.");
    }
    if (Date.now() > deadline) throw new InstagramError("Instagram is taking too long to process the photos. Try again in a minute.");
    await sleep(INSTAGRAM_TIMING.STATUS_POLL_INTERVAL_MS);
  }
}

/**
 * Publishes one photo, or a carousel when there are several, and returns the new post.
 * Every image URL must be a public JPEG.
 */
export async function publishPhotos(opts: {
  instagramUserId: string;
  accessToken: string;
  imageUrls: string[];
  caption: string;
}): Promise<{ mediaId: string; permalink: string | null }> {
  const { instagramUserId, accessToken, imageUrls, caption } = opts;
  if (imageUrls.length === 0) throw new InstagramError("Add a photo to the review first. Instagram posts need at least one.");

  let containerId: string;
  if (imageUrls.length === 1) {
    ({ id: containerId } = await graphPost<{ id: string }>(`${instagramUserId}/media`, {
      image_url: imageUrls[0]!,
      caption,
      access_token: accessToken,
    }));
    await waitUntilReady(containerId, accessToken);
  } else {
    const children: string[] = [];
    for (const imageUrl of imageUrls) {
      const child = await graphPost<{ id: string }>(`${instagramUserId}/media`, {
        image_url: imageUrl,
        is_carousel_item: "true",
        access_token: accessToken,
      });
      children.push(child.id);
    }
    for (const child of children) await waitUntilReady(child, accessToken);
    ({ id: containerId } = await graphPost<{ id: string }>(`${instagramUserId}/media`, {
      media_type: "CAROUSEL",
      children: children.join(","),
      caption,
      access_token: accessToken,
    }));
    await waitUntilReady(containerId, accessToken);
  }

  const { id: mediaId } = await graphPost<{ id: string }>(`${instagramUserId}/media_publish`, {
    creation_id: containerId,
    access_token: accessToken,
  });
  const media = await graphGet<{ permalink?: string }>(mediaId, { fields: "permalink", access_token: accessToken }).catch(() => ({
    permalink: undefined,
  }));
  return { mediaId, permalink: media.permalink ?? null };
}

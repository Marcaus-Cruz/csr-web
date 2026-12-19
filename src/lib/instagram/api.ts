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

// Sign-in (Facebook Login for Business with a Unified Login configuration) ----

export function authorizeUrl(opts: { appId: string; configId: string; redirectUri: string; state: string }): string {
  const url = new URL(INSTAGRAM.AUTHORIZE_URL);
  url.searchParams.set("client_id", opts.appId);
  url.searchParams.set("config_id", opts.configId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("override_default_response_type", "true");
  url.searchParams.set("state", opts.state);
  return url.href;
}

export interface AccessToken {
  accessToken: string;
  /** Null for system-user tokens set to never expire. */
  expiresAt: Date | null;
}

/** Trades the one-time sign-in code for a Business Integration System User token. */
export async function exchangeCode(opts: { appId: string; appSecret: string; redirectUri: string; code: string }): Promise<AccessToken> {
  const body = await graphGet<{ access_token: string; expires_in?: number }>("oauth/access_token", {
    client_id: opts.appId,
    client_secret: opts.appSecret,
    redirect_uri: opts.redirectUri,
    code: opts.code,
  });
  if (!body.access_token) throw new InstagramError("Meta didn't return a token");
  return {
    accessToken: body.access_token,
    expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000) : null,
  };
}

/** The Instagram account the user shared while signing in (the first, if they shared several). */
export async function getAccount(accessToken: string): Promise<{ instagramUserId: string; username: string } | null> {
  const { data } = await graphGet<{ data?: { id: string; username?: string }[] }>("me/assigned_instagram_accounts", {
    fields: "id,username",
    access_token: accessToken,
  });
  const account = data?.[0];
  if (!account) return null;
  const username =
    account.username ??
    (await graphGet<{ username?: string }>(account.id, { fields: "username", access_token: accessToken })).username ??
    "";
  return { instagramUserId: account.id, username };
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

/**
 * Instagram API with Unified Login (new Meta apps can no longer use Instagram Login).
 * Permissions come from the Facebook Login for Business configuration, not from a scope parameter.
 * Docs: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/migration-guide
 */
export const INSTAGRAM = Object.freeze({
  API_VERSION: "v27.0",
  GRAPH_HOST: "https://graph.facebook.com",
  AUTHORIZE_URL: "https://www.facebook.com/v27.0/dialog/oauth",
  CALLBACK_PATH: "/api/instagram/callback",
  STATE_COOKIE: "instagram_oauth_state",
  STATE_MAX_AGE_SECONDS: 10 * 60,
});

/** Publishing rules Instagram enforces on feed posts. */
export const INSTAGRAM_LIMITS = Object.freeze({
  MAX_CAROUSEL_ITEMS: 20,
  MAX_CAPTION_CHARACTERS: 2200,
  MAX_HASHTAGS: 30,
  /** Feed photos must be between 4:5 (portrait) and 1.91:1 (landscape). */
  MIN_ASPECT_RATIO: 4 / 5,
  MAX_ASPECT_RATIO: 1.91,
  MAX_PHOTO_WIDTH: 1440,
  JPEG_QUALITY: 90,
});

export const INSTAGRAM_TIMING = Object.freeze({
  STATUS_POLL_INTERVAL_MS: 2000,
  STATUS_POLL_TIMEOUT_MS: 60_000,
});

/** Container states returned by GET /{container-id}?fields=status_code. */
export const CONTAINER_STATUS = Object.freeze({
  FINISHED: "FINISHED",
  IN_PROGRESS: "IN_PROGRESS",
  ERROR: "ERROR",
  EXPIRED: "EXPIRED",
  PUBLISHED: "PUBLISHED",
});

/** Query values the review and profile pages read to show the result of a connect or publish. */
export const INSTAGRAM_NOTICE = Object.freeze({
  QUERY_KEY: "instagram",
  CONNECTED: "connected",
  DISCONNECTED: "disconnected",
  DENIED: "denied",
  FAILED: "failed",
  NOT_CONFIGURED: "not-configured",
  NO_ACCOUNT: "no-account",
});

/** Notices shown in green rather than as an error. */
export const INSTAGRAM_GOOD_NOTICES: readonly string[] = Object.freeze([INSTAGRAM_NOTICE.CONNECTED, INSTAGRAM_NOTICE.DISCONNECTED]);

export const INSTAGRAM_NOTICE_TEXT: Readonly<Record<string, string>> = Object.freeze({
  [INSTAGRAM_NOTICE.CONNECTED]: "Instagram connected. You can now post reviews from their pages.",
  [INSTAGRAM_NOTICE.DISCONNECTED]: "Instagram disconnected.",
  [INSTAGRAM_NOTICE.DENIED]: "Instagram connection was cancelled.",
  [INSTAGRAM_NOTICE.FAILED]: "Couldn't connect Instagram. Try again.",
  [INSTAGRAM_NOTICE.NO_ACCOUNT]: "No Instagram account was shared. Connect again and pick your Instagram account.",
  [INSTAGRAM_NOTICE.NOT_CONFIGURED]: "Instagram isn't set up on this site yet (missing Meta app ID, secret or login configuration).",
});

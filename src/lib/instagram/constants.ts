/** Instagram API with Instagram Login. Docs: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login */
export const INSTAGRAM = Object.freeze({
  API_VERSION: "v27.0",
  GRAPH_HOST: "https://graph.instagram.com",
  AUTHORIZE_URL: "https://www.instagram.com/oauth/authorize",
  TOKEN_URL: "https://api.instagram.com/oauth/access_token",
  SCOPES: Object.freeze(["instagram_business_basic", "instagram_business_content_publish"]),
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
  /** Long-lived tokens last 60 days; a refresh is allowed once the token is a day old. */
  MIN_TOKEN_AGE_FOR_REFRESH_MS: 24 * 60 * 60 * 1000,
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
});

/** Notices shown in green rather than as an error. */
export const INSTAGRAM_GOOD_NOTICES: readonly string[] = Object.freeze([INSTAGRAM_NOTICE.CONNECTED, INSTAGRAM_NOTICE.DISCONNECTED]);

export const INSTAGRAM_NOTICE_TEXT: Readonly<Record<string, string>> = Object.freeze({
  [INSTAGRAM_NOTICE.CONNECTED]: "Instagram connected. You can now post reviews from their pages.",
  [INSTAGRAM_NOTICE.DISCONNECTED]: "Instagram disconnected.",
  [INSTAGRAM_NOTICE.DENIED]: "Instagram connection was cancelled.",
  [INSTAGRAM_NOTICE.FAILED]: "Couldn't connect Instagram. Try again.",
  [INSTAGRAM_NOTICE.NOT_CONFIGURED]: "Instagram isn't set up on this site yet (missing app ID or secret).",
});

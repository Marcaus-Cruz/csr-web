import type { ReviewRow } from "../database.types";
import { formatCaption } from "../caption";
import { INSTAGRAM_LIMITS } from "./constants";

type CaptionReview = Parameters<typeof formatCaption>[0];
const ELLIPSIS = "…";
const HASHTAG_PATTERN = /#[\p{L}\p{N}_]+/gu;

/** Keeps at most the allowed number of hashtags, dropping the extras from the end. */
function limitHashtags(caption: string): string {
  let seen = 0;
  return caption.replace(HASHTAG_PATTERN, (tag) => (++seen <= INSTAGRAM_LIMITS.MAX_HASHTAGS ? tag : "")).replace(/[ \t]+$/gm, "");
}

/**
 * The review caption, fitted to Instagram's limits: 2,200 characters and 30 hashtags.
 * Drops the hitlist first, then shortens the body, and always keeps the hashtag line.
 */
export function instagramCaption(review: CaptionReview & Pick<ReviewRow, "hashtags">, hitlist: string[] = []): string {
  const max = INSTAGRAM_LIMITS.MAX_CAPTION_CHARACTERS;
  const withHitlist = limitHashtags(formatCaption(review, hitlist));
  if (withHitlist.length <= max) return withHitlist;

  const withoutHitlist = limitHashtags(formatCaption(review, []));
  if (withoutHitlist.length <= max) return withoutHitlist;

  const tagLine = limitHashtags(review.hashtags.map((tag) => `#${tag}`).join(" "));
  const body = limitHashtags(formatCaption({ ...review, hashtags: [] }, []));
  const tail = tagLine ? `\n\n${tagLine}` : "";
  const room = Math.max(0, max - tail.length - ELLIPSIS.length);
  return `${body.slice(0, room).trimEnd()}${ELLIPSIS}${tail}`.slice(0, max);
}

import { INSTAGRAM_LIMITS } from "./constants";

export interface CropBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Clamps an aspect ratio (width / height) into the range Instagram accepts for feed photos. */
export function clampAspectRatio(ratio: number): number {
  return Math.min(INSTAGRAM_LIMITS.MAX_ASPECT_RATIO, Math.max(INSTAGRAM_LIMITS.MIN_ASPECT_RATIO, ratio));
}

/** The centred crop of a width x height image that has the target aspect ratio. */
export function centerCrop(width: number, height: number, targetRatio: number): CropBox {
  if (width <= 0 || height <= 0) throw new Error("Image has no size");
  const ratio = width / height;
  if (Math.abs(ratio - targetRatio) < 0.005) return { left: 0, top: 0, width, height };
  if (ratio > targetRatio) {
    const croppedWidth = Math.round(height * targetRatio);
    return { left: Math.floor((width - croppedWidth) / 2), top: 0, width: croppedWidth, height };
  }
  const croppedHeight = Math.round(width / targetRatio);
  return { left: 0, top: Math.floor((height - croppedHeight) / 2), width, height: croppedHeight };
}

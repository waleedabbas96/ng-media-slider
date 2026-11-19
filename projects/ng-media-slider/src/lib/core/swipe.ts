export interface PointerSample {
  x: number;
  y: number;
  /** Timestamp in ms. */
  t: number;
}

/** Gestures must finish within this time (ms). */
export const SWIPE_MAX_DURATION_MS = 1000;
/** Minimum horizontal distance (px). */
export const SWIPE_MIN_DISTANCE_PX = 30;
/** Horizontal movement must exceed vertical movement by this factor. */
export const SWIPE_HORIZONTAL_RATIO = 3;

/**
 * Classifies a gesture from its start and end points.
 * Parity reference: `swipe()` / `swipeLightboxImg()`: under 1000 ms, more than
 * 30 px horizontally, and horizontal movement more than 3× the vertical.
 * Moving left means `next`.
 */
export function classifySwipe(start: PointerSample, end: PointerSample): 'next' | 'prev' | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const duration = end.t - start.t;
  const isSwipe =
    duration < SWIPE_MAX_DURATION_MS &&
    Math.abs(dx) > SWIPE_MIN_DISTANCE_PX &&
    Math.abs(dx) > Math.abs(dy * SWIPE_HORIZONTAL_RATIO);
  if (!isSwipe) {
    return null;
  }
  return dx < 0 ? 'next' : 'prev';
}

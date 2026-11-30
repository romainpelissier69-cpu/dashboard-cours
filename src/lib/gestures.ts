// Touch gestures as pure decisions (the components only feed them numbers).

/** A long press opens the menu after this delay (same as the planning grid). */
export const LONG_PRESS_MS = 550;
/** The finger may move this far (px) during a long press or a tap. */
export const TAP_TOLERANCE_PX = 10;
/** A swipe must travel at least this far horizontally... */
export const SWIPE_MIN_PX = 64;
/** ...be clearly more horizontal than vertical... */
export const SWIPE_RATIO = 2;
/** ...and be quick (a slow drag is not a swipe). */
export const SWIPE_MAX_MS = 800;

/** True when the finger moved too far for a tap or a long press. */
export function movedTooFar(dx: number, dy: number, tolerance = TAP_TOLERANCE_PX): boolean {
  return Math.hypot(dx, dy) > tolerance;
}

/**
 * Direction of a swipe: finger to the left = `next` page, to the right = `previous`.
 * Null when it was too short, too slow or too vertical (that is a scroll, never a page change).
 */
export function swipeDirection(dx: number, dy: number, durationMs: number): 'previous' | 'next' | null {
  if (durationMs > SWIPE_MAX_MS) return null;
  if (Math.abs(dx) < SWIPE_MIN_PX) return null;
  if (Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return null;
  return dx < 0 ? 'next' : 'previous';
}

/** Keeps a floating box of `width` × `height` inside the viewport, near the point (x, y). */
export function clampToViewport(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  margin = 8,
): { left: number; top: number } {
  const left = Math.max(margin, Math.min(x, viewportWidth - width - margin));
  // Open upwards when there is not enough room below the point.
  const below = y + height + margin <= viewportHeight;
  const top = below ? y : Math.max(margin, y - height);
  return { left, top: Math.max(margin, Math.min(top, viewportHeight - height - margin)) };
}

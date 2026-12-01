// Going back from the full-screen reader to the same place (P2-M21): before opening it, the page remembers its
// scroll position and the button that opened it; when that page shows again, it scrolls back there and puts the
// focus back on the button. Kept in sessionStorage (this tab only, never exported), so a reload of the
// full-screen page still comes back to the right place.
import { useCallback, useLayoutEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';

export const READER_RETURN_KEY = 'dashboard-cours:reader-return';

export type ReturnPoint = {
  /** Route of the page to come back to (`/matieres/histoire`). */
  path: string;
  /** Vertical scroll of the page, in pixels. */
  scrollY: number;
  /** Id of the element to focus again (the button that opened the reader). */
  focusId?: string;
};

/** Navigation state given to a full-screen page: where it was opened from. */
export type ReaderState = { from?: string };

function isReturnPoint(value: unknown): value is ReturnPoint {
  if (typeof value !== 'object' || value === null) return false;
  const point = value as Record<string, unknown>;
  return (
    typeof point.path === 'string' &&
    typeof point.scrollY === 'number' &&
    Number.isFinite(point.scrollY) &&
    (point.focusId === undefined || typeof point.focusId === 'string')
  );
}

export function rememberReturn(point: ReturnPoint, storage: Storage = sessionStorage): void {
  try {
    storage.setItem(READER_RETURN_KEY, JSON.stringify(point));
  } catch {
    // Private mode or full storage: going back still works, at the top of the page.
  }
}

/** The return point saved for `path`, removed once read; `null` for any other page. */
export function takeReturn(path: string, storage: Storage = sessionStorage): ReturnPoint | null {
  try {
    const raw = storage.getItem(READER_RETURN_KEY);
    if (!raw) return null;
    const point: unknown = JSON.parse(raw);
    if (!isReturnPoint(point) || point.path !== path) return null;
    storage.removeItem(READER_RETURN_KEY);
    return point;
  } catch {
    return null;
  }
}

/** Opens a full-screen page, remembering where to come back to on the current page. */
export function useOpenReader() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(
    (to: string, focusId?: string) => {
      rememberReturn({ path: pathname, scrollY: Math.round(window.scrollY), ...(focusId ? { focusId } : {}) });
      navigate(to, { state: { from: pathname } satisfies ReaderState });
    },
    [navigate, pathname],
  );
}

/** On the page that opened a full-screen reader: back at the same scroll position, focus on the same button. */
export function useRestoreReturn() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const point = takeReturn(pathname);
    if (!point) return;
    const restore = () => {
      window.scrollTo(0, point.scrollY);
      if (point.focusId) document.getElementById(point.focusId)?.focus({ preventScroll: true });
    };
    restore();
    // Once more after the next paint: the page may still have been growing (formulas, entrance cascade).
    requestAnimationFrame(restore);
  }, [pathname]);
}

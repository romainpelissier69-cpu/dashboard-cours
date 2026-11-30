import { useSyncExternalStore } from 'react';

/** True while the media query matches (false where `matchMedia` does not exist, e.g. in tests). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = typeof window !== 'undefined' ? window.matchMedia?.(query) : undefined;
      list?.addEventListener('change', notify);
      return () => list?.removeEventListener('change', notify);
    },
    () => (typeof window !== 'undefined' ? window.matchMedia?.(query).matches === true : false),
    () => false,
  );
}

/** Screens narrower than the desktop layout (`lg`): phones and tablets, where the sidebar leaves little room. */
export const COMPACT_QUERY = '(max-width: 1023.98px)';

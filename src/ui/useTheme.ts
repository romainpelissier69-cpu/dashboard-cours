import { flushSync } from 'react-dom';
import { create } from 'zustand';
import { applyTheme, parseTheme, readTheme, writeTheme, type Theme } from '../lib/theme';

type ThemeState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

function initialTheme(): Theme {
  // The boot script of index.html has already applied it; jsdom (tests) has no attribute yet.
  const applied = typeof document === 'undefined' ? undefined : document.documentElement.dataset.theme;
  return applied ? parseTheme(applied) : readTheme();
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };

/**
 * Applies a palette with a cross-fade of the whole screen (View Transitions API). Element transitions stay off
 * meanwhile: fading them one by one made every outline flash, because borders lagged behind backgrounds.
 * Browsers without the API, and reduced motion, switch at once.
 */
function crossFade(apply: () => void) {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return apply();
  const root = document.documentElement;
  const restore = () => root.classList.remove('theme-switching');
  root.classList.add('theme-switching');
  const doc = document as ViewTransitionDocument;
  if (doc.startViewTransition && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    // React must render inside the callback, so the new screen is complete when it fades in.
    void doc.startViewTransition(() => flushSync(apply)).finished.finally(restore);
    return;
  }
  apply();
  // Two frames: the new colors are painted before transitions come back.
  window.requestAnimationFrame(() => window.requestAnimationFrame(restore));
}

/** Current palette (outside the data store: its own key, never exported, per device). */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: initialTheme(),
  setTheme: (theme) => {
    writeTheme(theme);
    crossFade(() => {
      applyTheme(theme);
      set({ theme });
    });
  },
}));

export function useTheme(): Theme {
  return useThemeStore((s) => s.theme);
}

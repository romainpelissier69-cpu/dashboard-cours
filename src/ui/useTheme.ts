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

/**
 * A palette change is instant: transitions are off while it is applied, otherwise borders fade later than the
 * backgrounds and every outline flashes for a moment (index.css).
 */
function freezeTransitions() {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
  const root = document.documentElement;
  root.classList.add('theme-switching');
  // Two frames: the new colors are painted before transitions come back.
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => root.classList.remove('theme-switching')));
}

/** Current palette (outside the data store: its own key, never exported, per device). */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: initialTheme(),
  setTheme: (theme) => {
    writeTheme(theme);
    freezeTransitions();
    applyTheme(theme);
    set({ theme });
  },
}));

export function useTheme(): Theme {
  return useThemeStore((s) => s.theme);
}

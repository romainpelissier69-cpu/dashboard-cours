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

/** Short color fade while the palette changes (colors only, never on reduced motion), see index.css. */
function fadeColors() {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add('look-changing');
  window.setTimeout(() => root.classList.remove('look-changing'), 260);
}

/** Current palette (outside the data store: its own key, never exported, per device). */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: initialTheme(),
  setTheme: (theme) => {
    writeTheme(theme);
    fadeColors();
    applyTheme(theme);
    set({ theme });
  },
}));

export function useTheme(): Theme {
  return useThemeStore((s) => s.theme);
}

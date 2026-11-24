import { create } from 'zustand';
import { applyTheme, readTheme, writeTheme, type Theme } from '../lib/theme';

type ThemeState = { theme: Theme; setTheme: (theme: Theme) => void; toggle: () => void };

function initialTheme(): Theme {
  // The boot script of index.html has already applied it; jsdom (tests) has no attribute yet.
  const attribute = typeof document === 'undefined' ? null : document.documentElement.dataset.theme;
  return attribute === 'light' || attribute === 'dark' ? attribute : readTheme();
}

/** Current theme (outside the data store: its own key, never exported). */
export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme(),
  setTheme: (theme) => {
    writeTheme(theme);
    applyTheme(theme);
    set({ theme });
  },
  toggle: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
}));

export function useTheme(): Theme {
  return useThemeStore((s) => s.theme);
}

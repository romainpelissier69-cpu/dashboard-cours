import { create } from 'zustand';
import { applyLook, isStyleAvailable, parseStyle, readLook, resolveLook, STYLE_KEY, writeStyle, writeTheme, type LookStyle, type Theme } from '../lib/theme';

type ThemeState = {
  /** Palette id (the V2 key keeps its name: `theme`). */
  theme: Theme;
  style: LookStyle;
  setTheme: (theme: Theme) => void;
  setStyle: (style: LookStyle) => void;
};

/** Style asked for, even when the current palette cannot show it (« Papier » kept while on a dark palette). */
let wantedStyle: LookStyle | undefined;

function initialLook() {
  // The boot script of index.html has already applied it; jsdom (tests) has no attribute yet.
  const root = typeof document === 'undefined' ? undefined : document.documentElement;
  try {
    const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(STYLE_KEY);
    if (stored) wantedStyle = parseStyle(stored);
  } catch {
    // No storage: the style starts as « Standard ».
  }
  return root?.dataset.theme ? resolveLook(root.dataset.theme, root.dataset.style) : readLook();
}

/** Short color fade while the look changes (colors only, never on reduced motion), see index.css. */
function fadeColors() {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add('look-changing');
  window.setTimeout(() => root.classList.remove('look-changing'), 260);
}

/** Current palette and style (outside the data store: their own keys, never exported, per device). */
export const useThemeStore = create<ThemeState>((set, get) => ({
  ...initialLook(),
  setTheme: (theme) => {
    // A style the new palette does not offer (« Papier » on a dark palette) shows as « Standard », but the
    // stored choice is kept: going back to a light palette brings the paper back.
    const look = resolveLook(theme, wantedStyle ?? get().style);
    writeTheme(theme);
    fadeColors();
    applyLook(look);
    set({ theme: look.theme, style: look.style });
  },
  setStyle: (style) => {
    if (!isStyleAvailable(get().theme, style)) return;
    wantedStyle = style;
    writeStyle(style);
    fadeColors();
    applyLook({ theme: get().theme, style });
    set({ style });
  },
}));

export function useTheme(): Theme {
  return useThemeStore((s) => s.theme);
}

export function useLookStyle(): LookStyle {
  return useThemeStore((s) => s.style);
}

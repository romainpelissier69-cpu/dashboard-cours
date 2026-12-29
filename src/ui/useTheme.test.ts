// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_KEY } from '../lib/theme';
import { useThemeStore } from './useTheme';

const root = document.documentElement;

afterEach(() => {
  delete (document as { startViewTransition?: unknown }).startViewTransition;
  useThemeStore.getState().setTheme('dark');
  root.classList.remove('theme-switching');
  localStorage.clear();
});

describe('palette change', () => {
  it('cross-fades: the palette is applied inside the view transition, with element transitions off', async () => {
    let update = () => {};
    let finish = () => {};
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const start = vi.fn((callback: () => void) => {
      update = callback;
      return { finished };
    });
    Object.assign(document, { startViewTransition: start });

    useThemeStore.getState().setTheme('sauge');
    expect(start).toHaveBeenCalledOnce();
    expect(localStorage.getItem(THEME_KEY)).toBe('sauge');
    expect(root.classList.contains('theme-switching')).toBe(true);
    expect(root.dataset.theme).not.toBe('sauge');

    update();
    expect(root.dataset.theme).toBe('sauge');
    expect(useThemeStore.getState().theme).toBe('sauge');

    finish();
    await vi.waitFor(() => expect(root.classList.contains('theme-switching')).toBe(false));
  });

  it('switches at once in a browser without view transitions', () => {
    useThemeStore.getState().setTheme('violet');
    expect(root.dataset.theme).toBe('violet');
  });
});

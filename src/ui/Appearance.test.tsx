// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { THEME_KEY } from '../lib/theme';
import { AppearanceSettings } from './Appearance';
import { useThemeStore } from './useTheme';

afterEach(() => {
  cleanup();
  useThemeStore.getState().setTheme('dark');
  localStorage.clear();
});

const current = () => [document.documentElement.dataset.theme, localStorage.getItem(THEME_KEY)];

describe('AppearanceSettings', () => {
  it('picks a color in the current mode, then switches that color between dark and light', () => {
    render(<AppearanceSettings />);
    const mode = screen.getByRole('switch', { name: 'Mode sombre' });
    expect(mode.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Sauge' }));
    expect(current()).toEqual(['sauge-nuit', 'sauge-nuit']);

    fireEvent.click(mode);
    expect(current()).toEqual(['sauge', 'sauge']);
    expect(mode.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('button', { name: 'Sauge' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Bleu' }));
    expect(current()).toEqual(['bleu', 'bleu']);
    fireEvent.click(mode);
    expect(current()).toEqual(['bleu-nuit', 'bleu-nuit']);
  });
});

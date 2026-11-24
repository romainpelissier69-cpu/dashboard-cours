import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../lib/color';
import { brandStops, chromeColors, hero, darkColors, hexToChannels, lightColors, palettes, tailwindColors, themeVariables, type ColorName } from './tokens';

// Every text color used on each background in the UI (WCAG AA for normal text: 4.5:1), in both themes.
const textPairs: [ColorName, ColorName][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surface-raised'],
  ['text', 'surface-sunken'],
  ['muted', 'background'],
  ['muted', 'surface'],
  ['muted', 'surface-raised'],
  ['muted', 'surface-sunken'],
  ['brand', 'surface'],
  ['brand', 'background'],
  ['primary', 'surface'],
  ['primary', 'surface-raised'],
  ['primary', 'background'],
  ['primary', 'primary-soft'],
  ['primary-foreground', 'primary'],
  ['primary-foreground', 'primary-strong'],
  ['accent-strong', 'surface'],
  ['text', 'accent'],
  ['danger', 'surface'],
  ['danger', 'danger-soft'],
  ['warning', 'surface'],
  ['warning', 'warning-soft'],
  ['success', 'surface'],
  ['success', 'success-soft'],
  ['event-perso', 'event-perso-soft'],
  ['event-rdv', 'event-rdv-soft'],
  ['event-sortie', 'event-sortie-soft'],
  ['event-anniversaire', 'event-anniversaire-soft'],
  ['event-devoir', 'event-devoir-soft'],
  ['event-autre', 'event-autre-soft'],
];

// Interface elements and large text (WCAG 1.4.11 and large text: 3:1).
const uiPairs: [ColorName, ColorName][] = [
  ['primary', 'background'],
  ['border-strong', 'surface'],
  ['border-strong', 'surface-raised'],
  ['muted', 'surface-raised'],
  ['accent-strong', 'background'],
];

describe.each(['light', 'dark'] as const)('%s palette', (theme) => {
  const palette = palettes[theme];

  it.each(textPairs)('%s on %s is readable (contrast >= 4.5)', (foreground, background) => {
    expect(contrastRatio(palette[foreground], palette[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiPairs)('%s on %s is visible (contrast >= 3)', (foreground, background) => {
    expect(contrastRatio(palette[foreground], palette[background])).toBeGreaterThanOrEqual(3);
  });

  it('defines a CSS variable for every color and effect', () => {
    const vars = themeVariables(theme);
    for (const name of Object.keys(lightColors)) expect(vars[`--c-${name}`]).toMatch(/^\d+ \d+ \d+$/);
    expect(vars['--gradient-brand']).toContain('linear-gradient');
    expect(vars['--shadow-card']).toBeTruthy();
  });

  it.each([0, 1, 2])('button text is readable on brand gradient stop %i (blue, violet, red)', (index) => {
    expect(contrastRatio(palette['primary-foreground'], brandStops[theme][index])).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the brand red apart from the danger red', () => {
    expect(palette['accent-strong']).not.toBe(palette.danger);
  });

  it('uses its background as the browser chrome color', () => {
    expect(chromeColors[theme]).toBe(palette.background);
  });
});

describe('welcome banner (always dark)', () => {
  it.each(['text', 'brand', 'primary'] as const)('dark %s is readable on the banner', (name) => {
    expect(contrastRatio(darkColors[name], hero.base)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkColors[name], hero.brightest)).toBeGreaterThanOrEqual(3);
  });

  it('secondary text is readable even on the brightest spot of the halos', () => {
    expect(contrastRatio(hero.muted, hero.base)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(hero.muted, hero.brightest)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('design tokens', () => {
  it('gives both palettes the same color names', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it('maps Tailwind colors to CSS variables with an alpha slot', () => {
    expect(tailwindColors['danger-soft']).toBe('rgb(var(--c-danger-soft) / <alpha-value>)');
    expect(hexToChannels('#0f1f1a')).toBe('15 31 26');
  });

  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });
});

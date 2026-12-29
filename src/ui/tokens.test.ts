import { describe, expect, it } from 'vitest';
import { contrastRatio, luminance } from '../lib/color';
import {
  brandStops,
  chromeColors,
  darkColors,
  effects,
  hero,
  hexToChannels,
  islands,
  lightColors,
  COLOR_FAMILIES,
  familyOf,
  PALETTE_IDS,
  PLAIN_IDS,
  paletteMeta,
  palettes,
  tailwindColors,
  themeVariables,
  type ColorName,
} from './tokens';

// Every text color used on each background in the UI (WCAG AA for normal text: 4.5:1), in every palette.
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

/** Hue in degrees (0 to 360) of a `#RRGGBB` color. */
function hue(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function hueDistance(a: string, b: string): number {
  const d = Math.abs(hue(a) - hue(b));
  return Math.min(d, 360 - d);
}

describe.each(PALETTE_IDS)('%s palette', (theme) => {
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
    expect(Object.keys(effects[theme]).sort()).toEqual(Object.keys(effects.light).sort());
  });

  it.each([0, 1, 2])('button text is readable on brand gradient stop %i', (index) => {
    expect(contrastRatio(palette['primary-foreground'], brandStops[theme][index])).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the brand accent apart from the danger red', () => {
    expect(palette['accent-strong']).not.toBe(palette.danger);
    expect(hueDistance(palette['accent-strong'], palette.danger) >= 20 || contrastRatio(palette['accent-strong'], palette.danger) >= 1.5).toBe(true);
  });

  it('keeps the success green apart from the action color (hue or lightness)', () => {
    expect(palette.success).not.toBe(palette.primary);
    expect(hueDistance(palette.success, palette.primary) >= 25 || contrastRatio(palette.success, palette.primary) >= 1.5).toBe(true);
  });

  it('keeps the meaning of the functional colors (danger reddish, warning amber, success green)', () => {
    const h = (name: ColorName) => hue(palette[name]);
    expect(h('danger') <= 20 || h('danger') >= 340).toBe(true);
    expect(h('warning')).toBeGreaterThanOrEqual(25);
    expect(h('warning')).toBeLessThanOrEqual(50);
    expect(h('success')).toBeGreaterThanOrEqual(80);
    expect(h('success')).toBeLessThanOrEqual(175);
  });

  it('matches its scheme (dark palettes have a dark page, light ones a light page)', () => {
    const dark = paletteMeta[theme].scheme === 'dark';
    expect(luminance(palette.background) < 0.2).toBe(dark);
  });

  it('uses its background as the browser chrome color', () => {
    expect(chromeColors[theme]).toBe(palette.background);
  });

  describe('always-dark welcome banner', () => {
    const island = islands[theme];
    it.each(['text', 'brand', 'primary'] as const)('banner %s is readable', (name) => {
      expect(contrastRatio(island.colors[name], island.base)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(island.colors[name], island.brightest)).toBeGreaterThanOrEqual(3);
    });

    it('secondary text is readable even on the brightest spot of the halos', () => {
      expect(contrastRatio(island.muted, island.base)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(island.muted, island.brightest)).toBeGreaterThanOrEqual(4.5);
    });

    it('banner buttons stay readable', () => {
      for (const stop of brandStops[theme]) expect(contrastRatio(palette['primary-foreground'], stop)).toBeGreaterThanOrEqual(4.5);
    });
  });

});

describe('Indigo palettes are the V2 ones, unchanged', () => {
  it('keeps the V2 values of both palettes', () => {
    expect(palettes.light).toBe(lightColors);
    expect(palettes.dark).toBe(darkColors);
    expect(lightColors.background).toBe('#f4f5fa');
    expect(darkColors.background).toBe('#07080e');
    expect(brandStops.light).toEqual(['#2f4fd8', '#6a3fd6', '#c8234e']);
    expect(brandStops.dark).toEqual(['#7d97ff', '#a98bff', '#ff7b98']);
    expect(islands.dark.muted).toBe(hero.muted);
    expect(chromeColors.dark).toBe('#07080e');
    expect(chromeColors.light).toBe('#f4f5fa');
  });
});

describe('design tokens', () => {
  it('gives every palette the same color names', () => {
    for (const id of PALETTE_IDS) expect(Object.keys(palettes[id]).sort()).toEqual(Object.keys(lightColors).sort());
  });

  it('names every palette and gives it a scheme', () => {
    for (const id of PALETTE_IDS) {
      expect(paletteMeta[id].label).toBeTruthy();
      expect(['light', 'dark']).toContain(paletteMeta[id].scheme);
    }
  });

  it('offers the palettes asked by Romain', () => {
    const plain = ['glacier', 'acier', 'sauge', 'rose', 'graphite', 'lavande', 'violet', 'orchidee', 'rose-vif', 'rouge'].flatMap((id) => [id, `${id}-nuit`]);
    expect([...PALETTE_IDS]).toEqual(['dark', 'light', 'bleu', 'bleu-nuit', ...plain]);
    expect([...PLAIN_IDS]).toEqual(plain);
  });

  it('gives every color a light and a dark palette, each palette used once', () => {
    expect(COLOR_FAMILIES.map((family) => family.label)).toEqual(['Indigo', 'Bleu', 'Glacier', 'Acier', 'Sauge', 'Graphite', 'Lavande', 'Violet', 'Orchidée', 'Rose', 'Rose poudré', 'Rouge']);
    expect(COLOR_FAMILIES.flatMap((family) => [family.light, family.dark]).sort()).toEqual([...PALETTE_IDS].sort());
    for (const family of COLOR_FAMILIES) {
      expect([paletteMeta[family.light].scheme, paletteMeta[family.dark].scheme]).toEqual(['light', 'dark']);
      expect(familyOf(family.dark)).toBe(family);
    }
  });

  it.each(PLAIN_IDS)('%s is plain: no gradient between two colors, no halo, no glow', (id) => {
    for (const name of ['gradient-brand', 'gradient-text', 'gradient-hero']) {
      const [first, ...others] = effects[id][name].match(/#[0-9a-f]{6}/g)!;
      expect(others.every((color) => color === first)).toBe(true);
    }
    expect(effects[id]['gradient-page']).toBe('none');
    expect(effects[id]['shadow-glow']).toBe('none');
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

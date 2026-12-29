import { describe, expect, it } from 'vitest';
import { GLASS_PHOTO_COLUMNS, glassPhotoSamples } from './glassPhotoSamples';
import { compositeOver, contrastRatio, luminance } from '../lib/color';
import {
  brandStops,
  chromeColors,
  darkColors,
  effects,
  glassBackdrop,
  glassBackdropCss,
  hero,
  hexToChannels,
  islands,
  lightColors,
  PALETTE_IDS,
  paletteMeta,
  palettes,
  paperStyle,
  styleVariables,
  tailwindColors,
  themeVariables,
  type ColorName,
  type ThemeName,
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

/**
 * Colors of the « Verre » backdrop as the browser paints it, sampled on a 41 × 41 grid of the page: each spot is
 * an elliptic radial gradient (alpha falling linearly from its center to its edge), the first spot on top. The
 * ellipse is given in % of the page width and height, so the sampling does not depend on the screen size.
 */
function backdropSamples(theme: ThemeName): string[] {
  const spec = glassBackdrop[theme];
  const percent = (pair: string) => pair.split(' ').map((v) => Number.parseFloat(v) / 100);
  const samples = new Set<string>();
  for (let i = 0; i <= 40; i++) {
    for (let j = 0; j <= 40; j++) {
      const [x, y] = [i / 40, j / 40];
      let color = spec.base;
      for (const spot of [...spec.spots].reverse()) {
        const [cx, cy] = percent(spot.at);
        const [rx, ry] = percent(spot.size);
        const distance = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (distance < 1) color = compositeOver(spot.color, spot.alpha * (1 - distance), color);
      }
      samples.add(color);
    }
  }
  return [...samples];
}

/** Rows of `#RRGGBB` cells of a « Glace liquide » background photo (glassPhotoSamples.ts). */
function photoCells(theme: 'glace' | 'glace-nuit'): string[][] {
  return glassPhotoSamples[theme].map((row) => Array.from({ length: GLASS_PHOTO_COLUMNS }, (_, i) => `#${row.slice(i * 6, i * 6 + 6)}`));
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

  describe('« Verre » style: readable on the worst spot of the backdrop', () => {
    const glass = glassBackdrop[theme];
    // Every color of the backdrop, each spot at its center included: the blur of the glass only averages them.
    const spots = [glass.base, ...glass.spots.map((spot) => compositeOver(spot.color, spot.alpha, glass.base)), ...backdropSamples(theme)];
    // « Glace liquide »: the background photo too, every cell under the cards, its top third under the page titles.
    const photo = theme === 'glace' || theme === 'glace-nuit' ? photoCells(theme) : [];
    const grounds = [...spots, ...photo.flat()];
    const titleGrounds = [...spots, ...photo.slice(0, 9).flat()];
    const card = (ground: string) => compositeOver(palette.surface, glass.alpha, ground);

    it.each(['text', 'muted', 'brand', 'primary', 'danger', 'warning', 'success', 'accent-strong'] as const)('%s on a glass card (>= 4.5)', (name) => {
      for (const ground of grounds) expect(contrastRatio(palette[name], card(ground))).toBeGreaterThanOrEqual(4.5);
    });

    it('fields and interface elements stay visible on a glass card (>= 3)', () => {
      for (const ground of grounds) expect(contrastRatio(palette['border-strong'], card(ground))).toBeGreaterThanOrEqual(3);
    });

    it.each([
      ['danger', 'danger-soft'],
      ['warning', 'warning-soft'],
      ['success', 'success-soft'],
      ['text', 'accent'],
    ] as const)('%s on a tinted glass card (%s)', (foreground, tint) => {
      for (const ground of grounds) {
        expect(contrastRatio(palette[foreground], compositeOver(palette[tint], glass.toneAlpha, ground))).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('text right on the backdrop (page titles) stays readable', () => {
      for (const ground of titleGrounds) {
        expect(contrastRatio(palette.brand, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(palette.muted, ground)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('keeps the backdrop a static image of spots and is scheme-consistent', () => {
      expect(glassBackdropCss(theme)).toContain('radial-gradient');
      expect(Number(styleVariables(theme)['--glass-alpha'])).toBeGreaterThanOrEqual(glass.alpha);
      expect(Number(styleVariables(theme)['--glass-strong-alpha'])).toBeGreaterThan(glass.alpha);
      expect(luminance(glass.base) < 0.2).toBe(paletteMeta[theme].scheme === 'dark');
    });
  });

  if (paletteMeta[theme].scheme === 'light') {
    it('« Papier » style: titles and the active tab stay readable on the highlighter', () => {
      const { color, alpha } = paperStyle.highlighter;
      for (const ground of [palette.background, palette.surface]) {
        const marked = compositeOver(color, alpha, ground);
        for (const name of ['brand', 'primary', 'text'] as const) expect(contrastRatio(palette[name], marked)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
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
    const wanted: ThemeName[] = ['dark', 'light', 'bleu-nuit', 'creme-sauge', 'aurore', 'bleu-glacier', 'neon', 'emeraude', 'papier-clair', 'glace', 'glace-nuit'];
    for (const id of wanted) expect(PALETTE_IDS).toContain(id);
  });

  it('maps Tailwind colors to CSS variables with an alpha slot', () => {
    expect(tailwindColors['danger-soft']).toBe('rgb(var(--c-danger-soft) / <alpha-value>)');
    expect(hexToChannels('#0f1f1a')).toBe('15 31 26');
  });

  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });

  it('draws the paper grain inline (no file, no network)', () => {
    expect(paperStyle.texture.startsWith('url("data:image/svg+xml,')).toBe(true);
    expect(paperStyle.texture.length).toBeLessThan(700);
  });
});

describe('« Glace liquide » background photos', () => {
  it.each(['glace', 'glace-nuit'] as const)('%s: samples cover the whole photo', (theme) => {
    const rows = photoCells(theme);
    expect(rows).toHaveLength(27);
    for (const row of rows) for (const cell of row) expect(cell).toMatch(/^#[0-9a-f]{6}$/);
    expect(luminance(rows[13][24]) < 0.2).toBe(paletteMeta[theme].scheme === 'dark');
  });
});

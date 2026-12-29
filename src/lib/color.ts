// WCAG 2.x contrast helpers for `#RRGGBB` colors, and display colors of subjects per palette.
import { paletteScheme, palettes, type Scheme, type ThemeName } from '../ui/tokens';

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function toRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Relative luminance, from 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio between two colors, from 1 to 21 (4.5 is the minimum for normal text). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Mixes `hex` with `target` (`amount` from 0 = unchanged to 1 = target). */
export function mix(hex: string, target: string, amount: number): string {
  const a = toRgb(hex);
  const b = toRgb(target);
  return toHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount) as [number, number, number]);
}

/** `#RRGGBB` with an alpha channel, for tinted fills (`#RRGGBBAA`). */
export function withAlpha(hex: string, alpha: number): string {
  return `${hex}${Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0')}`;
}

/**
 * Color seen when `top` is painted with opacity `alpha` over the opaque `bottom` (alpha compositing): how a
 * translucent « Verre » surface looks over a spot of its backdrop.
 */
export function compositeOver(top: string, alpha: number, bottom: string): string {
  return mix(bottom, top, Math.min(1, Math.max(0, alpha)));
}

/**
 * Minimum contrast of a subject color against the page surface (graphical object): 3 on dark palettes; on light
 * ones, 1.35 for Indigo clair (V2 value, its pastels stay as they were) and 1.5 for the warmer V3 papers, where
 * pale yellows and greens would fade into the cream.
 */
export function minSubjectContrast(theme: ThemeName): number {
  const scheme: Scheme = paletteScheme(theme);
  if (scheme === 'dark') return 3;
  return theme === 'light' ? 1.35 : 1.5;
}

export type SubjectDisplay = {
  /** Color to draw dots, bars and borders with. */
  color: string;
  /** Readable text on `color` (dark or light). */
  text: string;
  /** Light tint of `color` for backgrounds behind normal text. */
  soft: string;
};

/**
 * Display color of a subject in a palette. The subject colors are Romain's data and are never changed: only
 * what is drawn is adjusted, against the palette's own surface. On a dark palette, a color too dark to see is
 * lightened; on a light palette, a color almost white is darkened.
 */
export function subjectDisplay(hex: string | undefined, theme: ThemeName): SubjectDisplay {
  const palette = palettes[theme];
  const scheme = paletteScheme(theme);
  const base = hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toLowerCase() : palette['subject-fallback'];
  const surface = palette.surface;
  const target = scheme === 'dark' ? '#ffffff' : '#000000';
  let color = base;
  for (let step = 1; step <= 20 && contrastRatio(color, surface) < minSubjectContrast(theme); step++) {
    color = mix(base, target, step * 0.05);
  }
  const text = contrastRatio(color, '#0f1f1a') >= contrastRatio(color, '#ffffff') ? '#0f1f1a' : '#ffffff';
  return { color, text, soft: withAlpha(color, scheme === 'dark' ? 0.2 : 0.28) };
}

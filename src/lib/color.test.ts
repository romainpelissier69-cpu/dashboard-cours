import { describe, expect, it } from 'vitest';
import { darkColors, lightColors, PALETTE_IDS, paletteMeta, palettes } from '../ui/tokens';
import { compositeOver, contrastRatio, minSubjectContrast, mix, subjectDisplay, withAlpha } from './color';
import { SUBJECT_COLORS } from '../features/subjects/subjects';

describe('color helpers', () => {
  it('mixes two colors', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('composites a translucent color over an opaque one', () => {
    expect(compositeOver('#ffffff', 0, '#000000')).toBe('#000000');
    expect(compositeOver('#ffffff', 1, '#000000')).toBe('#ffffff');
    expect(compositeOver('#ffffff', 0.5, '#000000')).toBe('#808080');
    expect(compositeOver('#ff0000', 2, '#000000')).toBe('#ff0000');
    expect(compositeOver('#ff0000', -1, '#123456')).toBe('#123456');
  });

  it('adds an alpha channel', () => {
    expect(withAlpha('#112233', 1)).toBe('#112233ff');
    expect(withAlpha('#112233', 0)).toBe('#11223300');
  });
});

describe('subjectDisplay', () => {
  it('keeps the default pastel colors unchanged in both themes', () => {
    for (const color of SUBJECT_COLORS) {
      expect(subjectDisplay(color, 'light').color).toBe(color);
      expect(subjectDisplay(color, 'dark').color).toBe(color);
    }
  });

  it('lightens a dark subject color in the dark theme so it stays visible', () => {
    const display = subjectDisplay('#1e3a8a', 'dark');
    expect(display.color).not.toBe('#1e3a8a');
    expect(contrastRatio(display.color, darkColors.surface)).toBeGreaterThanOrEqual(3);
    expect(subjectDisplay('#1e3a8a', 'light').color).toBe('#1e3a8a');
  });

  it('darkens an almost white color in the light theme', () => {
    const display = subjectDisplay('#fdfdfd', 'light');
    expect(contrastRatio(display.color, lightColors.surface)).toBeGreaterThanOrEqual(1.35);
  });

  it('picks a readable text color on the display color', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const color of [...SUBJECT_COLORS, '#1e3a8a', '#0f766e', '#000000', '#ffffff']) {
        const display = subjectDisplay(color, theme);
        expect(contrastRatio(display.text, display.color)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(PALETTE_IDS)('keeps every subject visible and labelled in the %s palette', (palette) => {
    expect(minSubjectContrast(palette)).toBeGreaterThanOrEqual(paletteMeta[palette].scheme === 'dark' ? 3 : 1.35);
    for (const color of [...SUBJECT_COLORS, '#1e3a8a', '#0f766e', '#000000', '#ffffff', '#fdfdfd', '#111111', '#ffff00']) {
      const display = subjectDisplay(color, palette);
      expect(contrastRatio(display.color, palettes[palette].surface)).toBeGreaterThanOrEqual(minSubjectContrast(palette));
      expect(contrastRatio(display.text, display.color)).toBeGreaterThanOrEqual(4.5);
    }
    expect(subjectDisplay(undefined, palette).color).toBe(palettes[palette]['subject-fallback']);
  });

  it('falls back to a token for a missing or invalid color', () => {
    expect(subjectDisplay(undefined, 'light').color).toBe(lightColors['subject-fallback']);
    expect(subjectDisplay('red', 'dark').color).toBe(darkColors['subject-fallback']);
  });

  it('never changes the stored value (pure function)', () => {
    const stored = '#2563EB';
    subjectDisplay(stored, 'dark');
    expect(stored).toBe('#2563EB');
  });
});

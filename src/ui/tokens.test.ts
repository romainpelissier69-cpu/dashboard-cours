import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../lib/color';
import { colors } from './tokens';

// Every text color used on each background in the UI (WCAG AA for normal text: 4.5:1).
const pairs: [keyof typeof colors, keyof typeof colors][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['muted', 'background'],
  ['muted', 'surface'],
  ['brand', 'surface'],
  ['primary', 'surface'],
  ['primary', 'background'],
  ['primary', 'primary-soft'],
  ['primary-foreground', 'primary'],
  ['text', 'accent'],
  ['danger', 'surface'],
  ['danger', 'danger-soft'],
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

describe('design tokens', () => {
  it.each(pairs)('%s on %s is readable (contrast >= 4.5)', (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });
});

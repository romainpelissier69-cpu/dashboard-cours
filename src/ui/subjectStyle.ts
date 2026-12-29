import { subjectDisplay } from '../lib/color';
import { PLAIN_IDS } from './tokens';
import { useTheme } from './useTheme';

/** Display colors of a subject in the current palette (the stored color is never changed). */
export function useSubjectDisplay(hex: string | undefined) {
  return subjectDisplay(hex, useTheme());
}

/**
 * Corner wash of a card in its subject's color (P2-M26): the subject is recognized at a glance, without a colored
 * border on the edge. Returns the inline `backgroundImage` builder; plain palettes stay flat (no wash).
 */
export function useSubjectWash(): (soft: string) => string | undefined {
  const plain = (PLAIN_IDS as readonly string[]).includes(useTheme());
  return (soft) => (plain ? undefined : `radial-gradient(120% 150% at 100% 0%, ${soft} 0%, transparent 58%)`);
}

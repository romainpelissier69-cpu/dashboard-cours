import { subjectDisplay } from '../lib/color';
import { useTheme } from './useTheme';

/** Display colors of a subject in the current palette (the stored color is never changed). */
export function useSubjectDisplay(hex: string | undefined) {
  return subjectDisplay(hex, useTheme());
}

/**
 * Corner wash of a card in its subject's color (P2-M26): the subject is recognized at a glance, without a colored
 * border on the edge. Used as an inline `backgroundImage`.
 */
export function subjectWash(soft: string): string {
  return `radial-gradient(120% 150% at 100% 0%, ${soft} 0%, transparent 58%)`;
}

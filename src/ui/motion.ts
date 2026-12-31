// Shared motion rules (conception §9.4): pure helpers (tested) and framer-motion variants.
import type { Variants } from 'framer-motion';
import { motionTokens } from './tokens';

/** Entrance delay of the n-th item of a cascade: 0.05 s, then every 0.08 s, capped at 0.7 s. */
export function staggerDelay(index: number): number {
  const delay = motionTokens.staggerStart + Math.max(0, index) * motionTokens.staggerStep;
  return Math.round(Math.min(delay, motionTokens.staggerMax) * 1000) / 1000;
}

/** Cubic ease-out (fast start, slow end), from 0 to 1. */
export function easeOutCubic(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return 1 - (1 - t) ** 3;
}

/** Value shown by a counter at a given progress (0 to 1), rounded to `decimals`. */
export function countAt(from: number, to: number, progress: number, decimals = 0): number {
  const factor = 10 ** decimals;
  return Math.round((from + (to - from) * easeOutCubic(progress)) * factor) / factor;
}

/** Smallest visible share of a non-zero bar, so a small value never looks like nothing. */
export const MIN_BAR_RATIO = 0.04;

/**
 * Height (or length) of each bar, from 0 to 1, relative to `max` (default: the largest value).
 * Negative values count as 0; a non-zero value is at least {@link MIN_BAR_RATIO}.
 */
export function barRatios(values: number[], max?: number): number[] {
  const top = max !== undefined && max > 0 ? max : Math.max(0, ...values);
  if (top <= 0) return values.map(() => 0);
  return values.map((value) => {
    if (!(value > 0)) return 0;
    return Math.min(1, Math.max(MIN_BAR_RATIO, value / top));
  });
}

/** Fractions (summing to 1 at most) of each part of a ring or a stacked bar. */
export function shares(values: number[]): number[] {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  return total > 0 ? values.map((v) => Math.max(0, v) / total) : values.map(() => 0);
}

/** Page wrapper: short fade and slide, then its animated children in cascade. */
export const pageVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.2,
      ease: motionTokens.easeOut,
      delayChildren: motionTokens.staggerStart,
      staggerChildren: motionTokens.staggerStep,
    },
  },
};

/** One block of a cascade (cards, sections): fade in and rise by 8 px. */
export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: motionTokens.enter, ease: motionTokens.easeOut } },
};

/** A group inside a page: it does not move itself, its blocks come one after the other. */
export const cascadeVariants: Variants = {
  hidden: {},
  show: { transition: { delayChildren: motionTokens.staggerStart, staggerChildren: motionTokens.staggerStep } },
};

/** Same, with an explicit capped delay (for long lists rendered by index). */
export const indexedItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: motionTokens.enter, ease: motionTokens.easeOut, delay: staggerDelay(index) },
  }),
};

/** Slide of the active pill from one entry to the next (menu, phone bar). */
export const pillSpring = { type: 'spring', stiffness: 520, damping: 40 } as const;

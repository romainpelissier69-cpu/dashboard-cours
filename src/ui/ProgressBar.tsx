import { motion, useReducedMotion } from 'framer-motion';
import { motionTokens } from './tokens';

type Props = {
  /** From 0 to 1. */
  value: number;
  label: string;
  tone?: 'primary' | 'warning' | 'success' | 'danger';
  className?: string;
  delay?: number;
};

const fills = {
  primary: 'bg-gradient-to-r from-primary via-primary-strong to-accent-strong',
  warning: 'bg-warning',
  success: 'bg-success',
  danger: 'bg-danger',
};

/** Bar that fills from the left (clip-path only, no width animation). */
export function ProgressBar({ value, label, tone = 'primary', className = 'h-2', delay = 0.15 }: Props) {
  const reduce = useReducedMotion();
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className={`overflow-hidden rounded-full bg-surface-sunken ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <motion.div
        className={`h-full w-full rounded-full ${fills[tone]}`}
        initial={reduce ? false : { clipPath: 'inset(0 100% 0 0 round 9999px)' }}
        animate={{ clipPath: `inset(0 ${100 - percent}% 0 0 round 9999px)` }}
        transition={{ duration: motionTokens.bars, ease: motionTokens.easeOut, delay }}
      />
    </div>
  );
}

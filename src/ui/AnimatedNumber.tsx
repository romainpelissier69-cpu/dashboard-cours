import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { countAt } from './motion';
import { motionTokens } from './tokens';

type Props = {
  value: number;
  /** Text of a value (e.g. `(n) => `${n} h``); integers by default. */
  format?: (value: number) => string;
  decimals?: number;
  className?: string;
};

/**
 * Number that counts up from 0 when it appears (0.8 s, slowing down), then from its previous value
 * when it changes. It writes the text directly (one frame at a time, no React render). Screen readers
 * only get the final value; reduced motion shows it at once.
 */
export function AnimatedNumber({ value, format = String, decimals = 0, className = '' }: Props) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const formatRef = useRef(format);
  formatRef.current = format;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const from = shown.current;
    if (reduce || from === value || typeof requestAnimationFrame !== 'function') {
      shown.current = value;
      element.textContent = formatRef.current(value);
      return;
    }
    const duration = motionTokens.count * 1000;
    let start: number | null = null;
    let frame = requestAnimationFrame(function step(time) {
      start ??= time;
      const progress = Math.min(1, (time - start) / duration);
      shown.current = countAt(from, value, progress, decimals);
      element.textContent = formatRef.current(shown.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, reduce, decimals]);

  return (
    <span className={`tabular-nums ${className}`}>
      <span ref={ref} aria-hidden="true">
        {format(reduce ? value : 0)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

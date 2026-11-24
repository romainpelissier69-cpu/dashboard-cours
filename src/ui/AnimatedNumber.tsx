import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { motionTokens } from './tokens';

type Props = {
  value: number;
  /** Text of a value (e.g. `(n) => `${n} h``); integers by default. */
  format?: (value: number) => string;
  decimals?: number;
  className?: string;
};

const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;

/**
 * Number that counts up from 0 when it appears (0.8 s, slowing down), then from its previous value
 * when it changes. Screen readers only get the final value; reduced motion shows it at once.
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
    if (reduce) {
      shown.current = value;
      element.textContent = formatRef.current(value);
      return;
    }
    const controls = animate(shown.current, value, {
      duration: motionTokens.count,
      ease: motionTokens.easeOut,
      onUpdate: (latest) => {
        shown.current = latest;
        element.textContent = formatRef.current(round(latest, decimals));
      },
    });
    return () => controls.stop();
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

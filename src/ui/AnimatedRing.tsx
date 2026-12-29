import { useId, type Key, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { shares } from './motion';
import { motionTokens } from './tokens';

export type RingSegment = { value: number; color: string; label: string };

type Props = {
  /** Single progress ring: value out of `max` (default 1). */
  value?: number;
  max?: number;
  /** Several parts (e.g. fiches by status), drawn one after the other. */
  segments?: RingSegment[];
  /** Accessible description of the whole ring. */
  label: string;
  size?: number;
  thickness?: number;
  children?: ReactNode;
  replayKey?: Key;
  delay?: number;
};

/** Progress ring that fills itself (stroke only), alone or in colored parts. */
export function AnimatedRing({ value = 0, max = 1, segments, label, size = 120, thickness = 10, children, replayKey, delay = 0.15 }: Props) {
  const reduce = useReducedMotion();
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const radius = (size - thickness) / 2;
  const center = size / 2;
  const gap = segments && segments.filter((s) => s.value > 0).length > 1 ? 0.012 : 0;

  const parts: { from: number; length: number; stroke: string }[] = [];
  if (segments) {
    let from = 0;
    shares(segments.map((s) => s.value)).forEach((share, index) => {
      if (share > 0) parts.push({ from, length: Math.max(0, share - gap), stroke: segments[index].color });
      from += share;
    });
  } else {
    parts.push({ from: 0, length: max > 0 ? Math.min(1, Math.max(0, value / max)) : 0, stroke: `url(#${gradientId})` });
  }

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg key={replayKey} width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={`-rotate-90 ${segments ? '' : 'ring-glow'}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'rgb(var(--c-primary))' }} />
            <stop offset="60%" style={{ stopColor: 'rgb(var(--c-primary-strong))' }} />
            <stop offset="100%" style={{ stopColor: 'rgb(var(--c-accent-strong))' }} />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r={radius} fill="none" strokeWidth={thickness} className="stroke-surface-sunken" />
        {parts.filter((part) => part.length > 0).map((part, index) => (
          <g key={index} transform={`rotate(${part.from * 360} ${center} ${center})`}>
            <motion.circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              style={{ stroke: part.stroke }}
              strokeWidth={thickness}
              strokeLinecap={gap ? 'butt' : 'round'}
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: part.length }}
              transition={{ duration: motionTokens.bars, ease: motionTokens.easeOut, delay: delay + index * 0.12 }}
            />
          </g>
        ))}
      </svg>
      {children && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>}
    </div>
  );
}

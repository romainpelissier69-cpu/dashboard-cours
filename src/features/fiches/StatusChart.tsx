import { motion, useReducedMotion } from 'framer-motion';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { AnimatedRing } from '../../ui/AnimatedRing';
import { shares } from '../../ui/motion';
import { motionTokens } from '../../ui/tokens';
import { FICHE_STATUSES, type Fiche, type FicheStatus } from '../../lib/schemas';
import { statusBreakdown } from '../../lib/stats';
import { STATUS_COLORS, STATUS_LABELS } from './fiches';

function describe(counts: Record<FicheStatus, number>): string {
  return FICHE_STATUSES.map((status) => `${counts[status]} ${STATUS_LABELS[status].toLowerCase()}`).join(', ');
}

/** Ring of the fiches by status, with the total in the middle and a legend. */
export function StatusRing({ fiches, size = 132 }: { fiches: Fiche[]; size?: number }) {
  const counts = statusBreakdown(fiches);
  return (
    <div className="flex flex-wrap items-center gap-5">
      <AnimatedRing
        size={size}
        thickness={12}
        label={`${counts.total} fiche${counts.total > 1 ? 's' : ''} : ${describe(counts)}`}
        segments={FICHE_STATUSES.map((status) => ({ value: counts[status], color: STATUS_COLORS[status], label: STATUS_LABELS[status] }))}
      >
        <span className="text-[1.9rem] font-extrabold leading-none tracking-tight text-brand">
          <AnimatedNumber value={counts.total} />
        </span>
        <span className="mt-1 text-caption text-muted">fiche{counts.total > 1 ? 's' : ''}</span>
      </AnimatedRing>
      <ul className="flex min-w-[9rem] flex-col gap-2 text-sm" aria-hidden="true">
        {FICHE_STATUSES.map((status) => (
          <li key={status} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] }} />
            <span className="flex-1 text-muted">{STATUS_LABELS[status]}</span>
            <span className="font-bold tabular-nums text-text">
              <AnimatedNumber value={counts[status]} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Thin stacked bar of the fiches by status, filling from the left. */
export function StatusBar({ fiches, delay = 0.2 }: { fiches: Fiche[]; delay?: number }) {
  const reduce = useReducedMotion();
  const counts = statusBreakdown(fiches);
  const parts = shares(FICHE_STATUSES.map((status) => counts[status]));
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunken" role="img" aria-label={`Fiches : ${describe(counts)}`}>
      {counts.total > 0 && (
        <motion.div
          className="flex h-full gap-0.5"
          initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ duration: motionTokens.bars, ease: motionTokens.easeOut, delay }}
        >
          {FICHE_STATUSES.map((status, index) =>
            parts[index] > 0 ? (
              <span key={status} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${parts[index] * 100}%`, backgroundColor: STATUS_COLORS[status] }} />
            ) : null,
          )}
        </motion.div>
      )}
    </div>
  );
}

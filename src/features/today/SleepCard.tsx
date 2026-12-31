import { Moon } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedRing } from '../../ui/AnimatedRing';
import { itemVariants } from '../../ui/motion';
import { cardBaseClass, cardToneClasses } from '../../ui/styles';
import { formatHours } from '../tracking/tracking';
import { bodyClass, CardTitle } from './cardParts';

/** A full ring is a night of 8 hours: a drawing, not a judgement. */
const FULL_NIGHT_MIN = 8 * 60;

type Props = {
  /** Last night, and the average of the last 7 days. */
  minutes: number | undefined;
  averageMin: number | null;
  enabled: boolean;
  onOpen: () => void;
};

/** Sleep in short: last night, the average, and a moon whose ring fills up. */
export function SleepCard({ minutes, averageMin, enabled, onOpen }: Props) {
  const entered = enabled && minutes !== undefined;
  const night = entered ? formatHours(minutes) : '—';
  const average = enabled && averageMin !== null ? `moyenne ${formatHours(averageMin)}` : undefined;
  const caption = !enabled ? 'Bientôt' : entered ? average : (average ?? 'Pas encore de nuit');
  return (
    <motion.section
      variants={itemVariants}
      aria-labelledby="sleep-card-title"
      className={`${cardBaseClass} ${cardToneClasses.default} relative flex min-h-[228px] flex-col ${bodyClass} ${enabled ? 'fx-lift' : ''}`}
    >
      <CardTitle id="sleep-card-title" icon={Moon}>
        Sommeil
      </CardTitle>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 pt-3 text-center">
        <AnimatedRing value={entered ? minutes : 0} max={FULL_NIGHT_MIN} size={96} thickness={8} label={entered ? `Nuit de ${night}` : 'Pas de nuit saisie'}>
          <Moon size={30} strokeWidth={1.75} className={entered ? 'text-primary' : 'text-muted'} aria-hidden="true" />
        </AnimatedRing>
        <p>
          <span className="block whitespace-nowrap text-title tabular-nums text-brand">{night}</span>
          {caption && <span className="block text-caption text-muted">{caption}</span>}
        </p>
      </div>
      {enabled && (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-label={entered ? `Sommeil, nuit de ${night}, corriger` : 'Sommeil, à saisir'}
          className="absolute inset-0 rounded-card"
        />
      )}
    </motion.section>
  );
}

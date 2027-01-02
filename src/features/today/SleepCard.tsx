import { Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedRing } from '../../ui/AnimatedRing';
import { Button } from '../../ui/Button';
import { itemVariants } from '../../ui/motion';
import { cardBaseClass, cardToneClasses } from '../../ui/styles';
import type { SleepLog } from '../../lib/schemas';
import { clockLabel } from '../../lib/words';
import { formatHours, sleepDuration } from '../tracking/tracking';
import { bodyClass, CardTitle } from './cardParts';

/** A full ring is a night of 8 hours: a drawing, not a judgement. */
const FULL_NIGHT_MIN = 8 * 60;

type Props = {
  /** Last night, and the average of the last 7 days (without the estimated ones). */
  log: SleepLog | undefined;
  averageMin: number | null;
  /** What the card proposes now: the button of the evening or of the morning, or the open night. */
  offer: 'bed' | 'wake' | 'asleep' | null;
  /** Time of « Je vais dormir », while the night is open. */
  bedtime?: string;
  onOpen: () => void;
  onBed: () => void;
  onWake: () => void;
  onCancelNight: () => void;
  onMoveBedtime: () => void;
};

/** Sleep in short: last night, the average, a moon whose ring fills up, and the night in two taps. */
export function SleepCard({ log, averageMin, offer, bedtime, onOpen, onBed, onWake, onCancelNight, onMoveBedtime }: Props) {
  const minutes = log && sleepDuration(log);
  const asleep = offer === 'asleep' && bedtime !== undefined;
  const night = minutes === undefined ? '—' : formatHours(minutes);
  const average = averageMin === null ? undefined : `moyenne ${formatHours(averageMin)}`;
  const caption = log?.estimated ? ['estimé', average].filter(Boolean).join(' · ') : log ? average : (average ?? 'Pas encore de nuit');
  return (
    <motion.section
      variants={itemVariants}
      aria-labelledby="sleep-card-title"
      className={`${cardBaseClass} ${cardToneClasses.default} fx-lift relative flex min-h-[228px] flex-col ${bodyClass}`}
    >
      <CardTitle id="sleep-card-title" icon={Moon}>
        Sommeil
      </CardTitle>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 pt-2 text-center">
        <AnimatedRing value={minutes ?? 0} max={FULL_NIGHT_MIN} size={offer ? 60 : 96} thickness={offer ? 6 : 8} label={log ? `Nuit de ${night}` : 'Pas de nuit saisie'}>
          <Moon size={offer ? 20 : 30} strokeWidth={1.75} className={log || asleep ? 'text-primary' : 'text-muted'} aria-hidden="true" />
        </AnimatedRing>
        {asleep ? (
          <p className="text-heading text-brand">Couché à {clockLabel(bedtime)}</p>
        ) : (
          <p>
            <span className="block whitespace-nowrap text-title tabular-nums text-brand">{night}</span>
            {caption && <span className="block text-caption text-muted">{caption}</span>}
          </p>
        )}
      </div>
      {!asleep && (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-label={log ? `Sommeil, nuit de ${night}${log.estimated ? ', estimée' : ''}, corriger` : 'Sommeil, à saisir'}
          className="absolute inset-0 rounded-card"
        />
      )}
      {offer === 'bed' && (
        <Button className="relative mt-2 min-h-[44px] !px-2" onClick={onBed}>
          <Moon size={16} aria-hidden="true" /> Je vais dormir
        </Button>
      )}
      {offer === 'wake' && (
        <Button className="relative mt-2 min-h-[44px] !px-2" onClick={onWake}>
          <Sun size={16} aria-hidden="true" /> Je suis réveillé
        </Button>
      )}
      {asleep && (
        <div className="relative mt-1 flex flex-wrap justify-center">
          <Button variant="ghost" className="min-h-[44px] !px-2" onClick={onCancelNight}>
            Annuler
          </Button>
          <Button variant="ghost" className="min-h-[44px] !px-2" onClick={onMoveBedtime}>
            Modifier l’heure
          </Button>
        </div>
      )}
    </motion.section>
  );
}

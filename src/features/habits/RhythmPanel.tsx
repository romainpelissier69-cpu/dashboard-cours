import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { capitalizeFirst } from '../../lib/text';
import { lifeDay } from '../../lib/lifeDay';
import { useWidth } from '../../ui/useWidth';
import { RHYTHM_WEEKS } from '../today/rhythm';
import { RhythmGrid } from '../today/RhythmGrid';
import { habitsPath } from '../today/today';
import { rhythm, type LifeIndex, type RhythmDay } from './habits';

const LONG_WEEKS = 24;
/** Narrower, 24 columns would be too small to touch or to read. */
const LONG_WIDTH = 340;

type Props = { index: LifeIndex; now: Date; selected?: string; large?: boolean };

/** The grid of the rhythm, its three totals, and 12 or 24 weeks when there is room. */
export function RhythmPanel({ index, now, selected, large = false }: Props) {
  const navigate = useNavigate();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [long, setLong] = useState(large);
  const [pointed, setPointed] = useState<RhythmDay | null>(null);
  const roomy = width >= LONG_WIDTH;
  const weeks = long && roomy ? LONG_WEEKS : RHYTHM_WEEKS;
  // The minute does not change the past: computed again when the data, the day or the hour of a moment changes.
  const minute = Math.floor(now.getTime() / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const result = useMemo(() => rhythm(index, now, weeks), [index, minute, weeks]);
  const today = lifeDay(now);
  const empty = index.habits.length === 0;
  const totals = [
    { label: result.activeDays > 1 ? 'jours actifs' : 'jour actif', value: result.activeDays },
    { label: result.completeDays > 1 ? 'jours complets' : 'jour complet', value: result.completeDays },
    { label: result.habitsDone > 1 ? 'habitudes faites' : 'habitude faite', value: result.habitsDone },
  ];

  return (
    <div ref={ref} className="flex flex-1 flex-col justify-center gap-3 pt-3">
      <RhythmGrid
        key={weeks}
        days={result.days}
        today={today}
        weeks={weeks}
        selected={selected}
        onOpen={(date) => navigate(habitsPath(date))}
        onPoint={setPointed}
        className={weeks === LONG_WEEKS ? (large ? 'max-w-[620px]' : 'max-w-[480px]') : large ? 'max-w-[320px]' : 'max-w-[258px]'}
      />
      {empty ? (
        <p className="text-center text-caption text-muted">Tes journées s’allumeront ici.</p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {totals.map(({ label, value }) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="text-caption text-muted">{label}</dt>
                <dd className="text-base font-bold tabular-nums text-brand">
                  <AnimatedNumber value={value} />
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex min-h-[28px] items-center justify-center gap-3">
            <p className="text-caption text-muted" aria-hidden="true">
              {pointed ? capitalizeFirst(pointed.label) : !roomy ? 'Touche un jour pour l’ouvrir.' : ''}
            </p>
            {roomy && !pointed && (
              <div role="group" aria-label="Période du rythme" className="flex gap-1">
                {[RHYTHM_WEEKS, LONG_WEEKS].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={weeks === value}
                    onClick={() => setLong(value === LONG_WEEKS)}
                    className={`relative h-7 rounded-full px-2.5 text-caption font-semibold after:absolute after:-inset-y-2 after:inset-x-0 ${weeks === value ? 'bg-primary-soft text-primary' : 'text-muted hover:text-text'}`}
                  >
                    {value} semaines
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

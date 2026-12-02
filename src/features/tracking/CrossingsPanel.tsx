import { useShallow } from 'zustand/react/shallow';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/ProgressBar';
import { useAppStore } from '../../store/useAppStore';
import { crossingLines, crossings, formatDecimal, formatHours, gradeItems, MIN_PAIRS, MIN_PER_SIDE, type Crossing } from './tracking';

/**
 * Sleep, screen time, revision time and grades side by side (P2-M10). Plain observations on the student's own
 * data, shown only with enough days: never a cause, never a score.
 */
export function CrossingsPanel() {
  const data = useAppStore(
    useShallow((s) => ({ sleepLogs: s.sleepLogs, screenTimeLogs: s.screenTimeLogs, studySessions: s.studySessions, grades: s.grades, copies: s.copies })),
  );
  const list = crossings({ ...data, grades: gradeItems(data) });

  return (
    <>
      <Card aria-labelledby="crossings-title">
        <h2 id="crossings-title" className="text-heading text-brand">
          Croisements
        </h2>
        <p className="mt-1 text-sm text-muted">
          Ce sont des observations sur tes propres données, pas des causes : un contrôle, une maladie, un week-end ou une sortie jouent aussi.
          Chaque comparaison partage tes jours en deux moitiés autour de ta valeur médiane, et n’apparaît qu’avec au moins {MIN_PAIRS} jours (ou
          notes) où les deux valeurs sont saisies, dont {MIN_PER_SIDE} de chaque côté : en dessous, un seul jour inhabituel suffirait à tout
          renverser.
        </p>
      </Card>
      {list.map((crossing) => (
        <CrossingCard key={crossing.id} crossing={crossing} />
      ))}
    </>
  );
}

function CrossingCard({ crossing }: { crossing: Crossing }) {
  const { comparison } = crossing;
  const lines = crossingLines(crossing);
  const titleId = `crossing-${crossing.id}`;
  const formatY = (value: number) => (crossing.y === 'grade' ? `${formatDecimal(value, 1)}/20` : formatHours(value));
  return (
    <Card aria-labelledby={titleId}>
      <h3 id={titleId} className="text-sm font-bold text-text">
        {crossing.title}
      </h3>
      {comparison.enough ? (
        <>
          <AnimatedBars
            className="mt-3"
            orientation="horizontal"
            max={crossing.y === 'grade' ? 20 : undefined}
            label={crossing.title}
            data={[
              { label: `≤ ${formatHours(comparison.median)}`, value: comparison.low.meanY, valueLabel: formatY(comparison.low.meanY), title: lines[0] },
              { label: `> ${formatHours(comparison.median)}`, value: comparison.high.meanY, valueLabel: formatY(comparison.high.meanY), title: lines[1] },
            ]}
          />
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-sm text-muted">{lines[0]}</p>
          <ProgressBar
            className="mt-2.5 h-1.5"
            value={comparison.pairs / MIN_PAIRS}
            label={`${crossing.title} : ${Math.min(comparison.pairs, MIN_PAIRS)} sur ${MIN_PAIRS}`}
          />
        </>
      )}
    </Card>
  );
}

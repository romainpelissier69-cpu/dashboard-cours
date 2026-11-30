import { CheckCircle2, Timer } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../ui/Button';
import { formatLongDate, todayLocal } from '../../lib/dates';
import type { Chapter, Fiche } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { formatDuration, minutesOnTarget } from '../study/study';
import { startStudy } from '../study/timerActions';
import { useStudyTimer } from '../study/useStudyTimer';
import { isReviewedOn, reviewCountLabel } from './revisions';

/**
 * « Dernière révision », « révisée N fois », the time measured by the timer (P2-M18), a button to check (or
 * uncheck) the fiche or chapter for today, and one to start the timer on it.
 */
export function ReviewToggle({ kind, item }: { kind: 'fiche' | 'chapter'; item: Fiche | Chapter }) {
  const setReviewed = useAppStore((s) => s.setReviewed);
  const { sessions, fiches } = useAppStore(useShallow((s) => ({ sessions: s.studySessions, fiches: s.fiches })));
  const timer = useStudyTimer();
  const today = todayLocal();
  const done = isReviewedOn(item, today);
  const feminine = kind === 'fiche';
  const minutes = minutesOnTarget(sessions, { kind, id: item.id }, fiches);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span className="text-muted">
        Dernière révision : {item.lastReviewedAt ? formatLongDate(item.lastReviewedAt) : 'jamais'} · {reviewCountLabel(item, feminine)}
        {minutes > 0 && ` · ${formatDuration(minutes)} chronométrée${minutes > 1 ? 's' : ''}`}
      </span>
      <Button variant={done ? 'primary' : 'secondary'} aria-pressed={done} onClick={() => setReviewed(kind, item.id, !done)}>
        <CheckCircle2 size={16} aria-hidden="true" /> {feminine ? 'Révisée' : 'Révisé'} aujourd’hui
      </Button>
      {!timer && (
        <Button
          variant="ghost"
          onClick={() =>
            startStudy(kind === 'fiche' ? { subjectId: item.subjectId, ficheId: item.id, type: 'fiche' } : { subjectId: item.subjectId, chapterId: item.id, type: 'cours' })
          }
        >
          <Timer size={16} aria-hidden="true" /> Chronométrer
        </Button>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { formatShortDate } from '../../lib/dates';
import type { Chapter, StudySession, Subject } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { formatDuration } from '../study/study';
import { SessionDialog } from '../study/SessionDialog';
import { levelBadge, levelText, offersPracticeRating, practicesOfChapter, practiceSummary } from './mastery';

/** Practice exams done on a chapter (study sessions of type « entraînement »): date, duration, level and note. Never a time of day. */
export function ChapterPractices({ chapter, subject }: { chapter: Chapter; subject: Subject | undefined }) {
  const sessions = useAppStore((s) => s.studySessions);
  const practices = practicesOfChapter(sessions, chapter.id);
  const [editing, setEditing] = useState<StudySession | 'new' | null>(null);
  if (!subject || (!offersPracticeRating(subject.kind) && practices.length === 0)) return null;
  const summary = practiceSummary(practices);

  return (
    <Card className="mb-6" aria-labelledby="practices-title">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="practices-title" className="text-heading text-brand">
          Entraînements
        </h2>
        <Button variant="secondary" className="min-h-[44px]" onClick={() => setEditing('new')}>
          <Plus size={16} aria-hidden="true" /> Ajouter
        </Button>
      </div>
      {practices.length === 0 ? (
        <p className="text-sm text-muted">Aucun sujet d’entraînement pour ce chapitre. Lance « Je bosse » et précise le type « Entraînement », ou ajoute-le à la main : tu pourras le noter.</p>
      ) : (
        <>
          <p className="mb-2 text-caption text-muted">
            {summary.count} entraînement{summary.count > 1 ? 's' : ''} · {formatDuration(summary.totalMinutes)}
            {summary.lastLevel !== undefined && ` · dernier niveau noté : ${levelText(subject.kind, summary.lastLevel)}`}
          </p>
          <ul className="divide-y divide-border">
            {practices.map((practice) => (
              <li key={practice.id}>
                <button type="button" className="-mx-2 flex w-[calc(100%+1rem)] min-h-[48px] flex-col gap-1 rounded-control px-2 py-2.5 text-left transition-colors hover:bg-surface-sunken" onClick={() => setEditing(practice)}>
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {formatShortDate(practice.date)} · {formatDuration(practice.durationMin)}
                    {practice.level !== undefined ? <Badge tone="primary">{levelBadge(practice.level)}</Badge> : <Badge>Pas noté</Badge>}
                  </span>
                  {practice.level !== undefined && <span className="text-caption text-muted">{levelText(subject.kind, practice.level)}</span>}
                  {practice.note && <span className="line-clamp-3 whitespace-pre-wrap break-words text-sm text-text">{practice.note}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {editing && (
        <SessionDialog
          session={editing === 'new' ? undefined : editing}
          defaultSubjectId={subject.id}
          defaultTarget={`chapter:${chapter.id}`}
          defaultType="entrainement"
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  );
}

import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { CalendarClock, ListChecks, Pencil } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { useRestoreReturn } from '../../ui/readerReturn';
import { FreeDayArt } from '../../ui/illustrations';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { SubjectChip } from '../../ui/SubjectChip';
import { useSubjectWash } from '../../ui/subjectStyle';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { capitalizeFirst } from '../../lib/text';
import { pickData, useAppStore } from '../../store/useAppStore';
import { countKnown, programCards } from '../cards/cardScope';
import { withStatuses } from '../cards/ficheStatus';
import { ReviseCards } from '../cards/ReviseCards';
import { countdown, DEADLINE_TYPE_LABELS } from '../deadlines/deadlines';
import { AutoProgramNote } from '../deadlines/AutoProgramNote';
import { emptyAutoText, programFormPath, thisExam } from '../deadlines/program';
import { RevisionRow } from '../revisions/RevisionRow';
import { COMPOSITION_LEAD_DAYS, EXAM_COUNT, planningPrograms } from '../revisions/revisions';

const countdownTones = { neutral: 'neutral', primary: 'primary', success: 'success', warning: 'warning', danger: 'danger' } as const;

/**
 * Planning (P2-M17): the next two DS, and the week of compositions from about five weeks before, each with what is
 * left to revise. No time, no session, no generation:
 * revising means checking fiches (or chapters).
 */
export function PlanningPage() {
  const data = withStatuses(useAppStore(useShallow(pickData)));
  const setReviewed = useAppStore((s) => s.setReviewed);
  useRestoreReturn();
  const theme = useTheme();
  const subjectWash = useSubjectWash();
  const today = todayLocal();
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const exams = planningPrograms(data, today);

  return (
    <>
      <PageHeader
        title="Planning"
        subtitle={`Les ${EXAM_COUNT} prochains DS, et la semaine de composition dès ${COMPOSITION_LEAD_DAYS / 7} semaines avant, avec les chapitres et les fiches à réviser pour chacun. Coche ce que tu as révisé.`}
      />

      {exams.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          art={<FreeDayArt className="h-28 w-auto" />}
          title="Pas de DS à venir"
          text="Ajoute un DS, une composition ou un bac blanc, son programme se remplit tout seul avec les chapitres vus depuis le DS précédent."
          action={
            <Link to="/echeances" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
              <CalendarClock size={16} aria-hidden="true" /> Ajouter une échéance
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {exams.map(({ deadline, program, unit, units, needsProgram }) => {
            const subject = subjectById.get(deadline.subjectId);
            const remaining = countdown(deadline.date, today);
            const display = subjectDisplay(subject?.color, theme);
            const done = units.filter((u) => u.reviewedToday).length;
            const cards = programCards(program, data.cards, data.fiches);
            return (
              <Card key={deadline.id} flush tone={deadline.type === 'composition' ? 'accent' : 'default'} aria-labelledby={`exam-${deadline.id}`}>
                <div
                  className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 border-b border-border px-4 py-3.5 sm:px-5"
                  style={{ backgroundImage: subjectWash(display.soft) }}
                >
                  <div className="min-w-0 flex-1">
                    <h2 id={`exam-${deadline.id}`} className="flex items-center gap-2 text-heading text-brand">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: display.color }} aria-hidden="true" />
                      <span className="break-words">{deadline.title}</span>
                    </h2>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-muted">
                      <SubjectChip color={subject?.color}>{subject?.name ?? 'Matière inconnue'}</SubjectChip>
                      <span>{capitalizeFirst(formatLongDate(deadline.date))}</span>
                    </p>
                    <div className="mt-1">
                      <AutoProgramNote deadline={deadline} program={program} today={today} />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="neutral">{DEADLINE_TYPE_LABELS[deadline.type]}</Badge>
                    <Badge tone={countdownTones[remaining.tone]}>{remaining.label}</Badge>
                  </div>
                </div>

                {countKnown(cards).total > 0 && (
                  <div className="border-b border-border px-4 py-3 sm:px-5">
                    <ReviseCards scope={{ kind: 'ds', id: deadline.id }} cards={cards} label={`Réviser ${thisExam(deadline.type)}`} name={deadline.title} />
                  </div>
                )}

                {needsProgram ? (
                  <div className="flex flex-col items-start gap-2 px-4 py-4 text-sm text-muted sm:px-5">
                    <p className="font-semibold text-text">Programme à préciser</p>
                    <p>Choisis les chapitres ou les fiches de ce DS pour voir quoi réviser.</p>
                    <Link to={programFormPath(deadline.id)} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                      <Pencil size={14} aria-hidden="true" /> Préciser le programme
                    </Link>
                  </div>
                ) : program.empty ? (
                  <p className="px-4 py-4 text-sm text-muted sm:px-5">{emptyAutoText(deadline, program)}</p>
                ) : (
                  <>
                    <p className="border-b border-border px-4 py-2 text-caption tabular-nums text-muted sm:px-5">
                      {units.length} {unit}
                      {units.length > 1 ? 's' : ''} au programme · {done} cochée{done > 1 ? 's' : ''} aujourd’hui
                    </p>
                    <ul className="divide-y divide-border">
                      {units.map((u) => (
                        <RevisionRow
                          key={`${u.kind}:${u.id}`}
                          unit={u}
                          subject={subjectById.get(u.subjectId)}
                          onToggle={(reviewed) => setReviewed(u.kind, u.id, reviewed)}
                        />
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { BookCheck } from 'lucide-react';
import { Card } from '../../ui/Card';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { addDays, formatShortDate } from '../../lib/dates';
import type { CalendarEvent } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { toggleEventDone } from './eventActions';
import { homeworkDue } from './homework';

/** Homework due today, late, and due tomorrow, in Focus cours. Hidden when there is none. */
export function HomeworkCard({ today }: { today: string }) {
  const { events, subjects } = useAppStore(useShallow((s) => ({ events: s.events, subjects: s.subjects })));
  const theme = useTheme();
  const { due, late } = homeworkDue(events, today);
  const tomorrow = homeworkDue(events, addDays(today, 1)).due;
  if (due.length + late.length + tomorrow.length === 0) return null;
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const group = (title: string, list: CalendarEvent[], tone = '') =>
    list.length > 0 && (
      <div>
        <h3 className={`px-4 pt-3 text-overline uppercase sm:px-5 ${tone || 'text-muted'}`}>{title}</h3>
        <ul className="divide-y divide-border">
          {list.map((event) => {
            const subject = event.subjectId ? subjectById.get(event.subjectId) : undefined;
            return (
              <li key={event.id} className="flex items-center gap-3 px-4 py-2 text-sm sm:px-5">
                <label className="-m-3.5 flex cursor-pointer items-center p-3.5">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={event.done === true}
                    onChange={() => toggleEventDone(event.id)}
                    aria-label={`${event.title}${subject ? ` (${subject.name})` : ''} : fait`}
                  />
                </label>
                <span className={`min-w-0 flex-1 ${event.done ? 'text-muted line-through' : ''}`}>
                  {subject && (
                    <span className="font-medium">
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: subjectDisplay(subject.color, theme).color }} aria-hidden="true" />
                      {subject.name} ·{' '}
                    </span>
                  )}
                  {event.title}
                </span>
                {event.date < today && <span className="shrink-0 text-xs text-danger">{formatShortDate(event.date)}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    );

  return (
    <Card flush className="mb-6" aria-labelledby="homework-title">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
        <h2 id="homework-title" className="flex items-center gap-2 text-heading text-brand">
          <BookCheck size={16} className="text-primary" aria-hidden="true" /> Devoirs
        </h2>
        <Link to="/cours/agenda?vue=jour" className="text-sm font-semibold text-primary hover:underline">
          Bilan du soir
        </Link>
      </div>
      <div className="pb-2">
        {group('En retard', late, 'text-danger')}
        {group("À rendre aujourd’hui", due)}
        {group('Pour demain', tomorrow)}
      </div>
    </Card>
  );
}

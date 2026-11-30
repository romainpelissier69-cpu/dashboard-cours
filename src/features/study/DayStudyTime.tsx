import { useShallow } from 'zustand/react/shallow';
import { Timer } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatDuration, sessionLine, sessionsOn, totalMinutes } from './study';

/** « Temps révisé : 1 h 20 » for a day of the agenda, with its sessions as plain lines (never a block in the grid). */
export function DayStudyTime({ date, today }: { date: string; today: string }) {
  const data = useAppStore(useShallow((s) => ({ subjects: s.subjects, fiches: s.fiches, chapters: s.chapters, studySessions: s.studySessions })));
  if (date > today) return null;
  const sessions = sessionsOn(data.studySessions, date);
  const total = totalMinutes(sessions);
  return (
    <section aria-label="Temps révisé" className="mb-4 rounded-control border border-border bg-surface px-3.5 py-2.5 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <Timer size={16} aria-hidden="true" className="text-primary" />
        Temps révisé : {total > 0 ? formatDuration(total) : 'aucun temps chronométré'}
      </p>
      {sessions.length > 0 && (
        <ul className="mt-1 flex flex-col gap-0.5 pl-6 text-caption text-muted">
          {sessions.map((s) => (
            <li key={s.id} className="truncate">
              {sessionLine(s, data)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

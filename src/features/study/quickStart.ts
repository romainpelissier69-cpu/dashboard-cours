// « Je bosse » (P2-M28): work on paper starts in one tap, so the subject has to be the right one before he touches
// anything. Pure.
import { addDays } from '../../lib/dates';
import type { StudySession } from '../../lib/schemas';
import { toMinutes } from '../../lib/time';
import type { AppData } from '../../store/data';
import { nextExams } from '../revisions/revisions';
import { slotOccurrences } from '../schedule/schedule';
import { sortSubjects } from '../subjects/subjects';

/** The last session started by hand, or entered afterwards: time counted by itself does not count. */
export function lastWorked(sessions: readonly StudySession[]): StudySession | undefined {
  const moment = (s: StudySession) => `${s.date} ${s.start}`;
  return sessions.reduce<StudySession | undefined>((last, s) => (s.auto || (last && moment(s) < moment(last)) ? last : s), undefined);
}

/** The last work, when it ended today: a session over midnight has the date of the day before. */
export function lastWorkOf(today: string, sessions: readonly StudySession[]): StudySession | undefined {
  const last = lastWorked(sessions);
  return last && addDays(last.date, Math.floor((toMinutes(last.start) + last.durationMin) / (24 * 60))) >= today ? last : undefined;
}

type StartData = Pick<AppData, 'subjects' | 'studySessions' | 'deadlines' | 'busySlots' | 'slotExceptions' | 'holidays' | 'settings'>;

/**
 * The subject proposed: the last one worked on, else today's lesson (the one that started last, or the first to come),
 * else the subject of the next test, else the first of the list.
 */
export function startingSubject(data: StartData, today: string, time: string): string | undefined {
  const known = (subjectId: string | undefined): subjectId is string => data.subjects.some((s) => s.id === subjectId);
  const last = lastWorked(data.studySessions);
  if (last && known(last.subjectId)) return last.subjectId;
  const { referenceEvenWeek, parityByWeekNumber } = data.settings;
  const lessons = slotOccurrences(today, { ...data, referenceEvenWeek, parityByWeekNumber })
    .filter(({ slot }) => slot.kind === 'cours' && known(slot.subjectId))
    .sort((a, b) => a.start.localeCompare(b.start));
  const lesson = lessons.filter((l) => l.start <= time).pop() ?? lessons[0];
  if (lesson) return lesson.slot.subjectId;
  const exam = nextExams(data.deadlines, today, Infinity).find((d) => known(d.subjectId));
  return exam?.subjectId ?? sortSubjects(data.subjects)[0]?.id;
}

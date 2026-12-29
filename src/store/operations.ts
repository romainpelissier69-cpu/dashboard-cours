// Pure state transitions on AppData. The Zustand store only wires them up.
import type {
  BusySlot,
  CalendarEvent,
  Chapter,
  Copy,
  Deadline,
  Fiche,
  Flashcard,
  GradeEntry,
  Holiday,
  JournalEntry,
  Level,
  ManualBlock,
  RevisionTask,
  ScreenTimeLog,
  Settings,
  SleepLog,
  SlotException,
  StudySession,
  StudentProfile,
  Subject,
  TeacherProfile,
} from '../lib/schemas';
import { withReview } from '../features/revisions/revisions';
import type { AppData } from './data';

type WithId = { id: string };

export function upsertById<T extends WithId>(items: T[], item: T): T[] {
  const index = items.findIndex((existing) => existing.id === item.id);
  if (index === -1) return [...items, item];
  const next = items.slice();
  next[index] = item;
  return next;
}

export function upsertSubject(data: AppData, subject: Subject): AppData {
  return { ...data, subjects: upsertById(data.subjects, subject) };
}

/**
 * Deletes a subject and everything that belongs to it (chapters, fiches, cards, teacher, deadlines, revision tasks,
 * the student's profile and copies: their online files become orphans, removed by the file cleanup, P2-M23;
 * the grades entered in « Cycle et suivi », P2-M10).
 */
export function deleteSubject(data: AppData, subjectId: string): AppData {
  const ficheIds = new Set(data.fiches.filter((f) => f.subjectId === subjectId).map((f) => f.id));
  const chapterIds = new Set(data.chapters.filter((c) => c.subjectId === subjectId).map((c) => c.id));
  const deadlineIds = new Set(data.deadlines.filter((d) => d.subjectId === subjectId).map((d) => d.id));
  return {
    ...data,
    subjects: data.subjects.filter((s) => s.id !== subjectId),
    teachers: data.teachers.filter((t) => t.subjectId !== subjectId),
    chapters: data.chapters.filter((c) => !chapterIds.has(c.id)),
    fiches: data.fiches.filter((f) => !ficheIds.has(f.id)),
    cards: data.cards.filter((c) => c.subjectId !== subjectId && !(c.ficheId !== undefined && ficheIds.has(c.ficheId))),
    deadlines: data.deadlines.filter((d) => !deadlineIds.has(d.id)),
    revisionTasks: data.revisionTasks.filter(
      (t) =>
        !deadlineIds.has(t.deadlineId) &&
        !(t.ficheId !== undefined && ficheIds.has(t.ficheId)) &&
        !(t.chapterId !== undefined && chapterIds.has(t.chapterId)),
    ),
    studySessions: data.studySessions.filter((s) => s.subjectId !== subjectId),
    studentProfiles: data.studentProfiles.filter((p) => p.subjectId !== subjectId),
    copies: data.copies.filter((c) => c.subjectId !== subjectId),
    grades: data.grades.filter((g) => g.subjectId !== subjectId),
    busySlots: data.busySlots.map((slot) =>
      slot.subjectId === subjectId ? { ...slot, subjectId: undefined } : slot,
    ),
    events: data.events.map((event) => {
      if (event.subjectId !== subjectId) return event;
      const next = { ...event };
      delete next.subjectId;
      return next;
    }),
  };
}

/** Saves a teacher profile and links it to its subject (one profile per subject). */
export function upsertTeacher(data: AppData, teacher: TeacherProfile): AppData {
  return {
    ...data,
    teachers: upsertById(data.teachers, teacher),
    subjects: data.subjects.map((s) => (s.id === teacher.subjectId ? { ...s, teacherId: teacher.id } : s)),
  };
}

export function deleteTeacher(data: AppData, teacherId: string): AppData {
  return {
    ...data,
    teachers: data.teachers.filter((t) => t.id !== teacherId),
    subjects: data.subjects.map((s) => (s.teacherId === teacherId ? { ...s, teacherId: undefined } : s)),
  };
}

export function upsertFiche(data: AppData, fiche: Fiche): AppData {
  return { ...data, fiches: upsertById(data.fiches, fiche) };
}

/** Deletes a fiche with its cards, removes it from deadline scopes and drops its revision tasks. */
export function deleteFiche(data: AppData, ficheId: string): AppData {
  return {
    ...data,
    fiches: data.fiches.filter((f) => f.id !== ficheId),
    cards: data.cards.filter((c) => c.ficheId !== ficheId),
    deadlines: data.deadlines.map((d) =>
      d.ficheIds.includes(ficheId) ? { ...d, ficheIds: d.ficheIds.filter((id) => id !== ficheId) } : d,
    ),
    revisionTasks: data.revisionTasks.filter((t) => t.ficheId !== ficheId),
    // The time spent stays (it was really spent): only the link to the fiche goes.
    studySessions: data.studySessions.map((s) => (s.ficheId === ficheId ? withoutTarget(s) : s)),
  };
}

/** Adds or corrects a flashcard (P2-M28). */
export function upsertCard(data: AppData, card: Flashcard): AppData {
  return { ...data, cards: upsertById(data.cards, card) };
}

export function deleteCard(data: AppData, cardId: string): AppData {
  return { ...data, cards: data.cards.filter((c) => c.id !== cardId) };
}

export function upsertChapter(data: AppData, chapter: Chapter): AppData {
  return { ...data, chapters: upsertById(data.chapters, chapter) };
}

/**
 * Deletes a chapter. Its fiches are kept with their cards (only detached from it), the cards attached to the
 * chapter alone go with it; it leaves the deadline programs and its revision sessions are dropped.
 */
export function deleteChapter(data: AppData, chapterId: string): AppData {
  return {
    ...data,
    chapters: data.chapters.filter((c) => c.id !== chapterId),
    fiches: data.fiches.map((f) => {
      if (f.chapterId !== chapterId) return f;
      const next = { ...f };
      delete next.chapterId;
      return next;
    }),
    cards: data.cards.filter((c) => c.chapterId !== chapterId),
    deadlines: data.deadlines.map((d) =>
      d.chapterIds?.includes(chapterId) ? { ...d, chapterIds: d.chapterIds.filter((id) => id !== chapterId) } : d,
    ),
    revisionTasks: data.revisionTasks.filter((t) => t.chapterId !== chapterId),
    studySessions: data.studySessions.map((s) => (s.chapterId === chapterId ? withoutTarget(s) : s)),
    copies: data.copies.map((c) => (c.chapterIds?.includes(chapterId) ? { ...c, chapterIds: c.chapterIds.filter((id) => id !== chapterId) } : c)),
  };
}

/** Sets the level of several chapters at once (e.g. while choosing the program of a test). */
export function setChapterLevels(data: AppData, levels: Record<string, Level>): AppData {
  return {
    ...data,
    chapters: data.chapters.map((c) => (levels[c.id] !== undefined && levels[c.id] !== c.level ? { ...c, level: levels[c.id] } : c)),
  };
}

export function upsertDeadline(data: AppData, deadline: Deadline): AppData {
  return { ...data, deadlines: upsertById(data.deadlines, deadline) };
}

/**
 * Deletes a deadline and its revision tasks; a copy (P2-M23) or a grade (P2-M10) that came from it stays,
 * without the link.
 */
export function deleteDeadline(data: AppData, deadlineId: string): AppData {
  return {
    ...data,
    deadlines: data.deadlines.filter((d) => d.id !== deadlineId),
    revisionTasks: data.revisionTasks.filter((t) => t.deadlineId !== deadlineId),
    copies: data.copies.map((c) => (c.deadlineId === deadlineId ? withoutDeadline(c) : c)),
    grades: data.grades.map((g) => (g.deadlineId === deadlineId ? withoutDeadline(g) : g)),
  };
}

/** A copy (or a grade) without its deadline link. */
export function withoutDeadline<T extends Copy | GradeEntry>(copy: T): T {
  const next = { ...copy };
  delete next.deadlineId;
  return next;
}

export function updateSettings(data: AppData, patch: Partial<Settings>): AppData {
  return { ...data, settings: { ...data.settings, ...patch } };
}

export function upsertBusySlots(data: AppData, slots: BusySlot[]): AppData {
  return { ...data, busySlots: slots.reduce((acc, slot) => upsertById(acc, slot), data.busySlots) };
}

export function deleteBusySlot(data: AppData, slotId: string): AppData {
  return {
    ...data,
    busySlots: data.busySlots.filter((s) => s.id !== slotId),
    slotExceptions: data.slotExceptions.filter((e) => e.slotId !== slotId),
  };
}

/** Sets the exception of a slot for one date (one exception per slot and date). */
export function setSlotException(data: AppData, exception: SlotException): AppData {
  const others = data.slotExceptions.filter((e) => !(e.slotId === exception.slotId && e.date === exception.date));
  return { ...data, slotExceptions: [...others, exception] };
}

export function clearSlotException(data: AppData, slotId: string, date: string): AppData {
  return { ...data, slotExceptions: data.slotExceptions.filter((e) => !(e.slotId === slotId && e.date === date)) };
}

export function upsertRevisionTask(data: AppData, task: RevisionTask): AppData {
  return { ...data, revisionTasks: upsertById(data.revisionTasks, task) };
}

/** Moves a revision task by hand: it becomes pinned, so regenerating the plan keeps it there. */
export function moveRevisionTask(data: AppData, taskId: string, date: string, start: string, end: string): AppData {
  return {
    ...data,
    revisionTasks: data.revisionTasks.map((t) => (t.id === taskId ? { ...t, date, start, end, pinned: true } : t)),
  };
}

/** Lets the planner move a task again. */
export function unpinRevisionTask(data: AppData, taskId: string): AppData {
  return {
    ...data,
    revisionTasks: data.revisionTasks.map((t) => {
      if (t.id !== taskId) return t;
      const next = { ...t };
      delete next.pinned;
      return next;
    }),
  };
}

/** Removes one occurrence of a weekly slot ("cette fois seulement"). */
export function skipSlotOnce(data: AppData, slotId: string, date: string, exceptionId: string): AppData {
  return setSlotException(data, { id: exceptionId, slotId, date, action: 'skip' });
}

/**
 * Moves one occurrence of a weekly slot ("cette fois seulement"). On the same day the occurrence
 * gets new hours; on another day it is skipped and replaced by a one-off block on the new day.
 */
export function moveSlotOnce(
  data: AppData,
  slotId: string,
  date: string,
  target: { date: string; start: string; end: string },
  ids: { exception: string; block: string },
): AppData {
  const slot = data.busySlots.find((s) => s.id === slotId);
  if (!slot) return data;
  if (target.date === date) {
    if (target.start === slot.start && target.end === slot.end) return clearSlotException(data, slotId, date);
    return setSlotException(data, {
      id: ids.exception,
      slotId,
      date,
      action: 'override',
      start: target.start,
      end: target.end,
    });
  }
  const skipped = skipSlotOnce(data, slotId, date, ids.exception);
  return upsertManualBlock(skipped, {
    id: ids.block,
    date: target.date,
    start: target.start,
    end: target.end,
    label: slot.label || 'Créneau déplacé',
  });
}

export function upsertEvent(data: AppData, event: CalendarEvent): AppData {
  return { ...data, events: upsertById(data.events, event) };
}

export function upsertEvents(data: AppData, events: CalendarEvent[]): AppData {
  return { ...data, events: events.reduce((acc, event) => upsertById(acc, event), data.events) };
}

export function deleteEvent(data: AppData, eventId: string): AppData {
  return { ...data, events: data.events.filter((e) => e.id !== eventId) };
}

/** Checks or unchecks a homework (or any event). */
export function setEventDone(data: AppData, eventId: string, done: boolean): AppData {
  return { ...data, events: data.events.map((e) => (e.id === eventId ? { ...e, done } : e)) };
}

/** Id of the journal entry of a date (one entry per date). */
export function journalId(date: string): string {
  return `journal-${date}`;
}

/** Saves the text of a day; an empty text removes the entry. */
export function setJournalText(data: AppData, date: string, text: string): AppData {
  const others = data.journal.filter((entry) => entry.date !== date);
  if (!text.trim()) return { ...data, journal: others };
  const existing = data.journal.find((entry) => entry.date === date);
  const entry: JournalEntry = { id: existing?.id ?? journalId(date), date, text };
  return { ...data, journal: [...others, entry].sort((a, b) => a.date.localeCompare(b.date)) };
}

export function upsertHoliday(data: AppData, holiday: Holiday): AppData {
  return { ...data, holidays: upsertById(data.holidays, holiday) };
}

export function deleteHoliday(data: AppData, holidayId: string): AppData {
  return { ...data, holidays: data.holidays.filter((h) => h.id !== holidayId) };
}

export function upsertManualBlock(data: AppData, block: ManualBlock): AppData {
  return { ...data, manualBlocks: upsertById(data.manualBlocks, block) };
}

export function deleteManualBlock(data: AppData, blockId: string): AppData {
  return { ...data, manualBlocks: data.manualBlocks.filter((b) => b.id !== blockId) };
}

export function replaceRevisionTasks(data: AppData, tasks: RevisionTask[]): AppData {
  return { ...data, revisionTasks: tasks };
}

/** Checks or unchecks a revision task; checking it also records its fiche or chapter as reviewed today. */
export function setTaskDone(data: AppData, taskId: string, done: boolean, today: string): AppData {
  const task = data.revisionTasks.find((t) => t.id === taskId);
  if (!task) return data;
  const reviewed = <T extends { id: string; lastReviewedAt?: string; reviewedOn?: string[] }>(item: T, id: string | undefined): T =>
    item.id === id ? withReview(item, today, true) : item;
  return {
    ...data,
    revisionTasks: data.revisionTasks.map((t) => (t.id === taskId ? { ...t, done } : t)),
    fiches: done && task.ficheId !== undefined ? data.fiches.map((f) => reviewed(f, task.ficheId)) : data.fiches,
    chapters: done && task.chapterId !== undefined ? data.chapters.map((c) => reviewed(c, task.chapterId)) : data.chapters,
  };
}

/**
 * Checks (or unchecks) a fiche or a chapter as revised today (P2-M17): one check per day at most, so « révisée N fois »
 * counts days; unchecking the same day gives back the previous date. Same data when there is nothing to change.
 */
export function setReviewed(data: AppData, target: { kind: 'fiche' | 'chapter'; id: string }, reviewed: boolean, today: string): AppData {
  if (target.kind === 'fiche') {
    const current = data.fiches.find((f) => f.id === target.id);
    if (!current) return data;
    const next = withReview(current, today, reviewed);
    return next === current ? data : { ...data, fiches: upsertById(data.fiches, next) };
  }
  const current = data.chapters.find((c) => c.id === target.id);
  if (!current) return data;
  const next = withReview(current, today, reviewed);
  return next === current ? data : { ...data, chapters: upsertById(data.chapters, next) };
}

/** A study session without its fiche or chapter (kept on its subject only). */
export function withoutTarget(session: StudySession): StudySession {
  const next = { ...session };
  delete next.ficheId;
  delete next.chapterId;
  return next;
}

/** Adds or corrects a study session (P2-M18). */
export function upsertStudySession(data: AppData, session: StudySession): AppData {
  return { ...data, studySessions: upsertById(data.studySessions, session) };
}

export function deleteStudySession(data: AppData, sessionId: string): AppData {
  return { ...data, studySessions: data.studySessions.filter((s) => s.id !== sessionId) };
}

/** Saves the student's profile of a subject (P2-M23). */
export function upsertStudentProfile(data: AppData, profile: StudentProfile): AppData {
  return { ...data, studentProfiles: upsertById(data.studentProfiles, profile) };
}

export function deleteStudentProfile(data: AppData, profileId: string): AppData {
  return { ...data, studentProfiles: data.studentProfiles.filter((p) => p.id !== profileId) };
}

/** Adds or corrects a scanned copy, a practice exam or a reference copy (P2-M23). */
export function upsertCopy(data: AppData, copy: Copy): AppData {
  return { ...data, copies: upsertById(data.copies, copy) };
}

/** Deletes a copy. Its online files are removed afterwards by the file cleanup, once nothing uses them. */
export function deleteCopy(data: AppData, copyId: string): AppData {
  return { ...data, copies: data.copies.filter((c) => c.id !== copyId) };
}

/** Adds or corrects a grade of « Cycle et suivi » (P2-M10). */
export function upsertGrade(data: AppData, grade: GradeEntry): AppData {
  return { ...data, grades: upsertById(data.grades, grade) };
}

export function deleteGrade(data: AppData, gradeId: string): AppData {
  return { ...data, grades: data.grades.filter((g) => g.id !== gradeId) };
}

/** Id of the night that ends on a date (P2-M10): one per wake-up day, the same on every device. */
export function sleepLogId(date: string): string {
  return `sommeil-${date}`;
}

/** Id of the screen time of a date (P2-M10): one per day, the same on every device. */
export function screenTimeId(date: string): string {
  return `ecran-${date}`;
}

/**
 * Saves the entry of a day: the entry already saved for that day is corrected (its id is kept), never doubled.
 * `previousDate`: the day the entry had before a correction that moved it (that day is emptied).
 */
function setDailyEntry<T extends { id: string; date: string }>(items: T[], entry: Omit<T, 'id'>, makeId: (date: string) => string, previousDate?: string): T[] {
  const existing = items.find((item) => item.date === entry.date) ?? items.find((item) => item.date === previousDate);
  const others = items.filter((item) => item.date !== entry.date && item.date !== previousDate);
  const saved = { ...entry, id: existing?.id ?? makeId(entry.date) } as T;
  return [...others, saved].sort((a, b) => a.date.localeCompare(b.date));
}

/** Saves the night of a wake-up day (P2-M10): corrected in place, never doubled. */
export function setSleepLog(data: AppData, log: Omit<SleepLog, 'id'>, previousDate?: string): AppData {
  return { ...data, sleepLogs: setDailyEntry(data.sleepLogs, log, sleepLogId, previousDate) };
}

export function deleteSleepLog(data: AppData, date: string): AppData {
  return { ...data, sleepLogs: data.sleepLogs.filter((l) => l.date !== date) };
}

/** Saves the screen time of a day (P2-M10): corrected in place, never doubled. */
export function setScreenTime(data: AppData, log: Omit<ScreenTimeLog, 'id'>, previousDate?: string): AppData {
  return { ...data, screenTimeLogs: setDailyEntry(data.screenTimeLogs, log, screenTimeId, previousDate) };
}

export function deleteScreenTime(data: AppData, date: string): AppData {
  return { ...data, screenTimeLogs: data.screenTimeLogs.filter((l) => l.date !== date) };
}

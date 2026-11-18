// Pure state transitions on AppData. The Zustand store only wires them up.
import type {
  BusySlot,
  Deadline,
  Fiche,
  ManualBlock,
  RevisionTask,
  Settings,
  Subject,
  TeacherProfile,
} from '../lib/schemas';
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

/** Deletes a subject and everything that belongs to it (fiches, teacher, deadlines, revision tasks). */
export function deleteSubject(data: AppData, subjectId: string): AppData {
  const ficheIds = new Set(data.fiches.filter((f) => f.subjectId === subjectId).map((f) => f.id));
  const deadlineIds = new Set(data.deadlines.filter((d) => d.subjectId === subjectId).map((d) => d.id));
  return {
    ...data,
    subjects: data.subjects.filter((s) => s.id !== subjectId),
    teachers: data.teachers.filter((t) => t.subjectId !== subjectId),
    fiches: data.fiches.filter((f) => !ficheIds.has(f.id)),
    deadlines: data.deadlines.filter((d) => !deadlineIds.has(d.id)),
    revisionTasks: data.revisionTasks.filter((t) => !deadlineIds.has(t.deadlineId) && !ficheIds.has(t.ficheId)),
    busySlots: data.busySlots.map((slot) =>
      slot.subjectId === subjectId ? { ...slot, subjectId: undefined } : slot,
    ),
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

/** Deletes a fiche, removes it from deadline scopes and drops its revision tasks. */
export function deleteFiche(data: AppData, ficheId: string): AppData {
  return {
    ...data,
    fiches: data.fiches.filter((f) => f.id !== ficheId),
    deadlines: data.deadlines.map((d) =>
      d.ficheIds.includes(ficheId) ? { ...d, ficheIds: d.ficheIds.filter((id) => id !== ficheId) } : d,
    ),
    revisionTasks: data.revisionTasks.filter((t) => t.ficheId !== ficheId),
  };
}

export function upsertDeadline(data: AppData, deadline: Deadline): AppData {
  return { ...data, deadlines: upsertById(data.deadlines, deadline) };
}

export function deleteDeadline(data: AppData, deadlineId: string): AppData {
  return {
    ...data,
    deadlines: data.deadlines.filter((d) => d.id !== deadlineId),
    revisionTasks: data.revisionTasks.filter((t) => t.deadlineId !== deadlineId),
  };
}

export function updateSettings(data: AppData, patch: Partial<Settings>): AppData {
  return { ...data, settings: { ...data.settings, ...patch } };
}

export function upsertBusySlots(data: AppData, slots: BusySlot[]): AppData {
  return { ...data, busySlots: slots.reduce((acc, slot) => upsertById(acc, slot), data.busySlots) };
}

export function deleteBusySlot(data: AppData, slotId: string): AppData {
  return { ...data, busySlots: data.busySlots.filter((s) => s.id !== slotId) };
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

/** Checks or unchecks a revision task; checking it also records the fiche as reviewed today. */
export function setTaskDone(data: AppData, taskId: string, done: boolean, today: string): AppData {
  const task = data.revisionTasks.find((t) => t.id === taskId);
  if (!task) return data;
  return {
    ...data,
    revisionTasks: data.revisionTasks.map((t) => (t.id === taskId ? { ...t, done } : t)),
    fiches: done
      ? data.fiches.map((f) =>
          f.id === task.ficheId && (!f.lastReviewedAt || f.lastReviewedAt < today) ? { ...f, lastReviewedAt: today } : f,
        )
      : data.fiches,
  };
}

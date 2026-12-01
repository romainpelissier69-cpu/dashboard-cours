import {
  DEFAULT_SETTINGS,
  type BusySlot,
  type CalendarEvent,
  type Chapter,
  type Deadline,
  type Fiche,
  type Holiday,
  type JournalEntry,
  type ManualBlock,
  type RevisionTask,
  type Settings,
  type StudySession,
  type SlotException,
  type Subject,
  type TeacherProfile,
} from '../lib/schemas';
/** Revision time (minutes) the planner could not place before a deadline. */
export type PlanAlert = { deadlineId: string; missingMin: number };

/** Last generated revision plan: when, what could not be placed, and on which data (to detect a stale plan). */
export type PlanMeta = { generatedAt: string; alerts: PlanAlert[]; fingerprint: string };

/** Everything the user owns (exported in backups). */
export type AppData = {
  subjects: Subject[];
  teachers: TeacherProfile[];
  /** Chapters (complete courses), since V2.1. */
  chapters: Chapter[];
  fiches: Fiche[];
  deadlines: Deadline[];
  busySlots: BusySlot[];
  manualBlocks: ManualBlock[];
  revisionTasks: RevisionTask[];
  slotExceptions: SlotException[];
  holidays: Holiday[];
  events: CalendarEvent[];
  journal: JournalEntry[];
  /** Time really spent revising (P2-M18). */
  studySessions: StudySession[];
  settings: Settings;
};

export const COLLECTION_KEYS = [
  'subjects',
  'teachers',
  'chapters',
  'fiches',
  'deadlines',
  'busySlots',
  'manualBlocks',
  'revisionTasks',
  'slotExceptions',
  'holidays',
  'events',
  'journal',
  'studySessions',
] as const;

export type CollectionKey = (typeof COLLECTION_KEYS)[number];

export function createEmptyData(): AppData {
  return {
    subjects: [],
    teachers: [],
    chapters: [],
    fiches: [],
    deadlines: [],
    busySlots: [],
    manualBlocks: [],
    revisionTasks: [],
    slotExceptions: [],
    holidays: [],
    events: [],
    journal: [],
    studySessions: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function hasUserData(data: AppData): boolean {
  return data.subjects.length + data.chapters.length + data.fiches.length + data.deadlines.length + data.teachers.length > 0;
}

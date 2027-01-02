import {
  DEFAULT_SETTINGS,
  type BusySlot,
  type CalendarEvent,
  type Chapter,
  type Copy,
  type Deadline,
  type Fiche,
  type Flashcard,
  type GradeEntry,
  type Habit,
  type HabitDay,
  type Holiday,
  type JournalEntry,
  type ManualBlock,
  type MoodLog,
  type RevisionTask,
  type ScreenTimeLog,
  type Settings,
  type SleepLog,
  type StudySession,
  type StudentProfile,
  type SlotException,
  type Subject,
  type TeacherProfile,
  type TrainingLog,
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
  /** Flashcards with their learning state (P2-M28). */
  cards: Flashcard[];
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
  /** The student's own profile per subject (P2-M23). */
  studentProfiles: StudentProfile[];
  /** Scanned papers: graded copies, practice exams, reference copies (P2-M23). Files are online, only referenced here. */
  copies: Copy[];
  /** « Cycle et suivi » (P2-M10): grades entered by hand (graded copies count too, without a copy here). */
  grades: GradeEntry[];
  /** « Cycle et suivi » (P2-M10): one night per wake-up day. */
  sleepLogs: SleepLog[];
  /** « Cycle et suivi » (P2-M10): screen time, one entry per day. */
  screenTimeLogs: ScreenTimeLog[];
  /** Habits (P2-M30): the list, stopped ones and older goals included. */
  habits: Habit[];
  /** Habits checked by hand, one entry per day (P2-M30). */
  habitDays: HabitDay[];
  /** Training sessions (P2-M30), private. */
  trainingLogs: TrainingLog[];
  /** How the day felt (P2-M30), private, one per day. */
  moodLogs: MoodLog[];
  settings: Settings;
};

export const COLLECTION_KEYS = [
  'subjects',
  'teachers',
  'chapters',
  'fiches',
  'cards',
  'deadlines',
  'busySlots',
  'manualBlocks',
  'revisionTasks',
  'slotExceptions',
  'holidays',
  'events',
  'journal',
  'studySessions',
  'studentProfiles',
  'copies',
  'grades',
  'sleepLogs',
  'screenTimeLogs',
  'habits',
  'habitDays',
  'trainingLogs',
  'moodLogs',
] as const;

/** Private collections (« Cycle et suivi » P2-M10, training and mood P2-M30): never read nor written by the Claude connector. */
export const TRACKING_KEYS = ['grades', 'sleepLogs', 'screenTimeLogs', 'trainingLogs', 'moodLogs'] as const satisfies readonly (typeof COLLECTION_KEYS)[number][];

export type CollectionKey = (typeof COLLECTION_KEYS)[number];

export function createEmptyData(): AppData {
  return {
    subjects: [],
    teachers: [],
    chapters: [],
    fiches: [],
    cards: [],
    deadlines: [],
    busySlots: [],
    manualBlocks: [],
    revisionTasks: [],
    slotExceptions: [],
    holidays: [],
    events: [],
    journal: [],
    studySessions: [],
    studentProfiles: [],
    copies: [],
    grades: [],
    sleepLogs: [],
    screenTimeLogs: [],
    habits: [],
    habitDays: [],
    trainingLogs: [],
    moodLogs: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** What makes a browser « not empty »: an empty one is filled from the account without a question, so nothing typed may be left out. */
const USER_DATA_KEYS = [
  'subjects',
  'chapters',
  'fiches',
  'deadlines',
  'teachers',
  'habits',
  'habitDays',
  'sleepLogs',
  'screenTimeLogs',
  'trainingLogs',
  'moodLogs',
] as const satisfies readonly CollectionKey[];

export function hasUserData(data: AppData): boolean {
  return USER_DATA_KEYS.some((key) => data[key].length > 0);
}

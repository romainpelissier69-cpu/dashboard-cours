import {
  DEFAULT_SETTINGS,
  type BusySlot,
  type Deadline,
  type Fiche,
  type ManualBlock,
  type RevisionTask,
  type Settings,
  type Subject,
  type TeacherProfile,
} from '../lib/schemas';

/** Everything the app persists. */
export type AppData = {
  subjects: Subject[];
  teachers: TeacherProfile[];
  fiches: Fiche[];
  deadlines: Deadline[];
  busySlots: BusySlot[];
  manualBlocks: ManualBlock[];
  revisionTasks: RevisionTask[];
  settings: Settings;
};

export const COLLECTION_KEYS = [
  'subjects',
  'teachers',
  'fiches',
  'deadlines',
  'busySlots',
  'manualBlocks',
  'revisionTasks',
] as const;

export type CollectionKey = (typeof COLLECTION_KEYS)[number];

export function createEmptyData(): AppData {
  return {
    subjects: [],
    teachers: [],
    fiches: [],
    deadlines: [],
    busySlots: [],
    manualBlocks: [],
    revisionTasks: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function hasUserData(data: AppData): boolean {
  return data.subjects.length + data.fiches.length + data.deadlines.length + data.teachers.length > 0;
}

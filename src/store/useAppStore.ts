import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  BusySlot,
  Chapter,
  Copy,
  Deadline,
  Fiche,
  Flashcard,
  GradeEntry,
  ManualBlock,
  RevisionTask,
  ScreenTimeLog,
  Settings,
  SleepLog,
  StudySession,
  StudentProfile,
  Subject,
  TeacherProfile,
} from '../lib/schemas';
import { todayLocal } from '../lib/dates';
import { applyImport, type ApplyOptions, type ImportPayload } from '../features/importer/importFormat';
import { createEmptyData, type AppData, type PlanMeta } from './data';
import { backupBeforeMigration, migrate, SCHEMA_VERSION, STORAGE_KEY, type PersistedState } from './migrations';
import * as ops from './operations';

type Actions = {
  upsertSubject: (subject: Subject) => void;
  deleteSubject: (subjectId: string) => void;
  upsertTeacher: (teacher: TeacherProfile) => void;
  deleteTeacher: (teacherId: string) => void;
  upsertChapter: (chapter: Chapter) => void;
  deleteChapter: (chapterId: string) => void;
  upsertFiche: (fiche: Fiche) => void;
  deleteFiche: (ficheId: string) => void;
  /** Flashcards (P2-M28). Answers go through `update` (src/features/cards/cardActions.ts). */
  upsertCard: (card: Flashcard) => void;
  deleteCard: (cardId: string) => void;
  upsertDeadline: (deadline: Deadline) => void;
  deleteDeadline: (deadlineId: string) => void;
  upsertBusySlots: (slots: BusySlot[]) => void;
  deleteBusySlot: (slotId: string) => void;
  upsertManualBlock: (block: ManualBlock) => void;
  deleteManualBlock: (blockId: string) => void;
  applyPlan: (tasks: RevisionTask[], meta: PlanMeta) => void;
  setTaskDone: (taskId: string, done: boolean) => void;
  /** Checks or unchecks a fiche or a chapter as revised today (P2-M17). */
  setReviewed: (kind: 'fiche' | 'chapter', id: string, reviewed: boolean) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Adds or corrects a study session (timer or manual entry, P2-M18). */
  upsertStudySession: (session: StudySession) => void;
  deleteStudySession: (sessionId: string) => void;
  /** The student's own profile in a subject (P2-M23). */
  upsertStudentProfile: (profile: StudentProfile) => void;
  deleteStudentProfile: (profileId: string) => void;
  /** Scanned copies, practice exams and reference copies (P2-M23). */
  upsertCopy: (copy: Copy) => void;
  deleteCopy: (copyId: string) => void;
  /** « Cycle et suivi » (P2-M10): grades, one night and one screen time per day (corrected, never doubled). */
  upsertGrade: (grade: GradeEntry) => void;
  deleteGrade: (gradeId: string) => void;
  setSleepLog: (log: Omit<SleepLog, 'id'>, previousDate?: string) => void;
  deleteSleepLog: (date: string) => void;
  setScreenTime: (log: Omit<ScreenTimeLog, 'id'>, previousDate?: string) => void;
  deleteScreenTime: (date: string) => void;
  markExported: (date: string) => void;
  importPayload: (payload: ImportPayload, options?: ApplyOptions) => void;
  /**
   * Replaces all the data by a copy received from the account (P2-M14). The caller copies the stored
   * data first (`backupBeforeSync`). Not undoable: undoing would make this browser differ from the account.
   */
  replaceData: (data: AppData) => void;
  /**
   * Takes the result of an automatic synchronisation (P2-M15). The caller copies the stored data first.
   * Clears the undo history: undoing would take back the other device's changes too.
   */
  applySynced: (data: AppData) => void;
  /** Applies any pure transition (for changes made of several operations, undone in one step). */
  update: (transition: (data: AppData) => AppData) => void;
  /**
   * Applies a change nobody asked for (time counted by itself, P2-M28): it is not a step to undo, and is made to each
   * step of the history too, so that « Annuler » gives back what was changed before it without losing it.
   */
  amend: (transition: (data: AppData) => AppData) => void;
  /** Restores the data as it was before the last change (in-memory history, not persisted). */
  undo: () => boolean;
};

/** Number of changes that can be undone. */
export const HISTORY_LIMIT = 20;

export type AppState = PersistedState & Actions & { past: AppData[] };

export function pickData(state: AppData): AppData {
  return {
    subjects: state.subjects,
    teachers: state.teachers,
    chapters: state.chapters,
    fiches: state.fiches,
    cards: state.cards,
    deadlines: state.deadlines,
    busySlots: state.busySlots,
    manualBlocks: state.manualBlocks,
    revisionTasks: state.revisionTasks,
    slotExceptions: state.slotExceptions,
    holidays: state.holidays,
    events: state.events,
    journal: state.journal,
    studySessions: state.studySessions,
    studentProfiles: state.studentProfiles,
    copies: state.copies,
    grades: state.grades,
    sleepLogs: state.sleepLogs,
    screenTimeLogs: state.screenTimeLogs,
    habits: state.habits,
    habitDays: state.habitDays,
    trainingLogs: state.trainingLogs,
    moodLogs: state.moodLogs,
    settings: state.settings,
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => {
      const apply = (transition: (data: AppData) => AppData) =>
        set((state) => {
          const before = pickData(state);
          return { ...transition(before), past: [...(state.past ?? []).slice(-(HISTORY_LIMIT - 1)), before] };
        });
      return {
        ...createEmptyData(),
        planMeta: null,
        past: [],
        update: (transition) => apply(transition),
        amend: (transition) => set((state) => ({ ...transition(pickData(state)), past: (state.past ?? []).map(transition) })),
        replaceData: (data) => set({ ...data, planMeta: null, past: [] }),
        applySynced: (data) => set({ ...data, past: [] }),
        undo: () => {
          const past = get().past ?? [];
          const previous = past[past.length - 1];
          if (!previous) return false;
          set({ ...previous, past: past.slice(0, -1) });
          return true;
        },
        upsertSubject: (subject) => apply((d) => ops.upsertSubject(d, subject)),
        deleteSubject: (id) => apply((d) => ops.deleteSubject(d, id)),
        upsertTeacher: (teacher) => apply((d) => ops.upsertTeacher(d, teacher)),
        deleteTeacher: (id) => apply((d) => ops.deleteTeacher(d, id)),
        upsertChapter: (chapter) => apply((d) => ops.upsertChapter(d, chapter)),
        deleteChapter: (id) => apply((d) => ops.deleteChapter(d, id)),
        upsertFiche: (fiche) => apply((d) => ops.upsertFiche(d, fiche)),
        deleteFiche: (id) => apply((d) => ops.deleteFiche(d, id)),
        upsertCard: (card) => apply((d) => ops.upsertCard(d, card)),
        deleteCard: (id) => apply((d) => ops.deleteCard(d, id)),
        upsertDeadline: (deadline) => apply((d) => ops.upsertDeadline(d, deadline)),
        deleteDeadline: (id) => apply((d) => ops.deleteDeadline(d, id)),
        upsertBusySlots: (slots) => apply((d) => ops.upsertBusySlots(d, slots)),
        deleteBusySlot: (id) => apply((d) => ops.deleteBusySlot(d, id)),
        upsertManualBlock: (block) => apply((d) => ops.upsertManualBlock(d, block)),
        deleteManualBlock: (id) => apply((d) => ops.deleteManualBlock(d, id)),
        applyPlan: (tasks, meta) => set((state) => ({ ...ops.replaceRevisionTasks(pickData(state), tasks), planMeta: meta })),
        setTaskDone: (id, done) => apply((d) => ops.setTaskDone(d, id, done, todayLocal())),
        setReviewed: (kind, id, reviewed) => apply((d) => ops.setReviewed(d, { kind, id }, reviewed, todayLocal())),
        updateSettings: (patch) => apply((d) => ops.updateSettings(d, patch)),
        upsertStudySession: (session) => apply((d) => ops.upsertStudySession(d, session)),
        deleteStudySession: (id) => apply((d) => ops.deleteStudySession(d, id)),
        upsertStudentProfile: (profile) => apply((d) => ops.upsertStudentProfile(d, profile)),
        deleteStudentProfile: (id) => apply((d) => ops.deleteStudentProfile(d, id)),
        upsertCopy: (copy) => apply((d) => ops.upsertCopy(d, copy)),
        deleteCopy: (id) => apply((d) => ops.deleteCopy(d, id)),
        upsertGrade: (grade) => apply((d) => ops.upsertGrade(d, grade)),
        deleteGrade: (id) => apply((d) => ops.deleteGrade(d, id)),
        setSleepLog: (log, previousDate) => apply((d) => ops.setSleepLog(d, log, previousDate)),
        deleteSleepLog: (date) => apply((d) => ops.deleteSleepLog(d, date)),
        setScreenTime: (log, previousDate) => apply((d) => ops.setScreenTime(d, log, previousDate)),
        deleteScreenTime: (date) => apply((d) => ops.deleteScreenTime(d, date)),
        markExported: (date) => apply((d) => ops.updateSettings(d, { lastExportAt: date })),
        importPayload: (payload, options) => apply((d) => applyImport(d, payload, options)),
      };
    },
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): PersistedState => ({ ...pickData(state), planMeta: state.planMeta }),
      // Called whenever the stored version differs from SCHEMA_VERSION (update or rollback).
      migrate: (persisted, version) => {
        backupBeforeMigration(localStorage, version, todayLocal());
        return migrate(persisted, version);
      },
    },
  ),
);

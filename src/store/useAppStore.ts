import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Deadline, Fiche, Settings, Subject, TeacherProfile } from '../lib/schemas';
import { applyImport, type ImportPayload } from '../features/importer/importFormat';
import { createEmptyData, type AppData } from './data';
import { migrate, SCHEMA_VERSION, STORAGE_KEY } from './migrations';
import * as ops from './operations';

type Actions = {
  upsertSubject: (subject: Subject) => void;
  deleteSubject: (subjectId: string) => void;
  upsertTeacher: (teacher: TeacherProfile) => void;
  deleteTeacher: (teacherId: string) => void;
  upsertFiche: (fiche: Fiche) => void;
  deleteFiche: (ficheId: string) => void;
  upsertDeadline: (deadline: Deadline) => void;
  deleteDeadline: (deadlineId: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  markExported: (date: string) => void;
  importPayload: (payload: ImportPayload) => void;
};

export type AppState = AppData & Actions;

export function pickData(state: AppData): AppData {
  return {
    subjects: state.subjects,
    teachers: state.teachers,
    fiches: state.fiches,
    deadlines: state.deadlines,
    busySlots: state.busySlots,
    manualBlocks: state.manualBlocks,
    revisionTasks: state.revisionTasks,
    settings: state.settings,
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => {
      const apply = (transition: (data: AppData) => AppData) => set((state) => transition(pickData(state)));
      return {
        ...createEmptyData(),
        upsertSubject: (subject) => apply((d) => ops.upsertSubject(d, subject)),
        deleteSubject: (id) => apply((d) => ops.deleteSubject(d, id)),
        upsertTeacher: (teacher) => apply((d) => ops.upsertTeacher(d, teacher)),
        deleteTeacher: (id) => apply((d) => ops.deleteTeacher(d, id)),
        upsertFiche: (fiche) => apply((d) => ops.upsertFiche(d, fiche)),
        deleteFiche: (id) => apply((d) => ops.deleteFiche(d, id)),
        upsertDeadline: (deadline) => apply((d) => ops.upsertDeadline(d, deadline)),
        deleteDeadline: (id) => apply((d) => ops.deleteDeadline(d, id)),
        updateSettings: (patch) => apply((d) => ops.updateSettings(d, patch)),
        markExported: (date) => apply((d) => ops.updateSettings(d, { lastExportAt: date })),
        importPayload: (payload) => apply((d) => applyImport(d, payload)),
      };
    },
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => pickData(state),
      migrate,
    },
  ),
);

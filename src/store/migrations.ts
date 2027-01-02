import { COLLECTION_KEYS, createEmptyData, type AppData, type PlanMeta } from './data';

/**
 * Bump when the persisted shape changes, and add a step in {@link migrate} with a test.
 * Never remove an old step: data saved by any earlier version must still load (conception §5.5).
 */
export const SCHEMA_VERSION = 16;

/** NEVER CHANGE: the user's data lives under this key at the production address. */
export const STORAGE_KEY = 'dashboard-cours:v1';

/** Raw copy of the stored data, taken just before a migration (one copy, replaced by the next one). */
export const MIGRATION_BACKUP_KEY = 'dashboard-cours:backup-before-migration';

export type MigrationBackup = {
  /** Local day of the copy (`YYYY-MM-DD`). */
  savedOn: string;
  /** Version of the data that was copied, and version of the code that migrated it. */
  fromVersion: number;
  toVersion: number;
  /** Exact content of {@link STORAGE_KEY} before the migration. */
  raw: string;
};

/** What is saved in localStorage: the user's data plus derived planner metadata. */
export type PersistedState = AppData & { planMeta: PlanMeta | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPlanMeta(value: unknown): PlanMeta | null {
  if (!isRecord(value)) return null;
  const { generatedAt, alerts, fingerprint } = value;
  if (typeof generatedAt !== 'string' || typeof fingerprint !== 'string' || !Array.isArray(alerts)) return null;
  return { generatedAt, fingerprint, alerts: alerts as PlanMeta['alerts'] };
}

/**
 * Brings persisted data from any older version to the current shape.
 * Missing collections or settings are filled with defaults; unknown keys are dropped.
 */
export function migrate(persisted: unknown, fromVersion: number): PersistedState {
  const source = isRecord(persisted) ? persisted : {};
  const data = createEmptyData();

  // Version 0 -> 1: initial shape.
  // Version 1 -> 2: new `slotExceptions` collection (filled with [] below) and optional `RevisionTask.pinned`.
  // Version 2 -> 3: new `holidays` collection, optional `BusySlot.schoolDaysOnly` / `weeks`
  // and `Settings.referenceEvenWeek`.
  // Version 3 -> 4: new `events` collection (agenda).
  // Version 4 -> 5: new `journal` collection (bilan du soir).
  // Version 5 -> 6: optional planner preferences in `settings` (`dayStartWeekend`, `breakMin`, `afterSportMin`,
  // `preferredWindow`, `replanMissed`). Absent means "as before": nothing to transform.
  // Version 6 -> 7: optional `Settings.parityByWeekNumber` (week parity from the ISO week number). Absent means
  // "as before" (alternation every week): nothing to transform.
  // Version 7 -> 8 (V2.1): new `chapters` collection (filled with [] below), optional `Fiche.chapterId` and
  // `Deadline.chapterIds`, and a revision task may target a chapter (`chapterId`) instead of a fiche: every
  // stored task still has its `ficheId`, so nothing to transform.
  // Version 8 -> 9 (P2-M17): optional `reviewedOn` (days checked as revised) on fiches and chapters. Absent means
  // "as before": nothing to transform. An item that only has a `lastReviewedAt` counts as « révisée 1 fois » when
  // read (`reviewDays`), and gets its `reviewedOn` the first time it is checked. `pass`, `revisionTasks` and the
  // planner preferences stay as they are.
  // Version 9 -> 10 (P2-M18): new `studySessions` collection (time measured by the timer or entered by hand),
  // filled with [] below. Nothing else is transformed: older data is left exactly as it was.
  // Version 10 -> 11 (P2-M19): optional `Subject.kind`, `Chapter.level` and, for a practice exam, `StudySession.level`
  // and `note`. Absent means « not chosen » / « not rated yet »: nothing to transform, and nothing is invented for
  // older data (a type guessed from a name or a level made up would be wrong, and would break the frozen backup test).
  // Version 11 -> 12 (P2-M20): new deadline type `evaluation` (a value added to the enum). Nothing to transform:
  // older deadlines keep their type (a QCM saved as « autre » stays « autre », changed by hand only). The version
  // still goes up so that a device running older code pauses the sync (« newer version ») instead of rejecting
  // a document that contains an evaluation.
  if (fromVersion < 12) {
    // Nothing to do: no stored value changes.
  }
  // Version 12 -> 13 (P2-M23): new `studentProfiles` and `copies` collections (the student's profile per subject,
  // scanned copies with their grade and analysis; the files themselves are online and only referenced), filled
  // with [] below. Nothing else is transformed.
  if (fromVersion < 13) {
    // Nothing to do: the new collections start empty.
  }
  // Version 13 -> 14 (P2-M10): new `grades`, `sleepLogs` and `screenTimeLogs` collections (the private « Cycle et
  // suivi » module), filled with [] below, and optional `Settings.cycleTracking` (absent = module hidden). Nothing
  // else is transformed: grades already recorded in copies stay there and are counted from there.
  if (fromVersion < 14) {
    // Nothing to do: the new collections start empty and the module stays hidden.
  }
  // Version 14 -> 15 (P2-M28): new `cards` collection (flashcards), filled with [] below, new study type `cartes`
  // and optional `StudySession.auto` (absent = started or entered by hand). Nothing else is transformed.
  if (fromVersion < 15) {
    // Nothing to do: the new collection starts empty and older sessions stay as they are.
  }
  // Version 15 -> 16 (P2-M30): new `habits`, `habitDays`, `trainingLogs` and `moodLogs` collections, filled with [] below;
  // optional `estimated` (nights, screen time), `Settings.firstName` and `Settings.nightStartedAt`. No habit is
  // created without a gesture of the user.
  if (fromVersion < 16) {
    // Nothing to do: the new collections start empty.
  }
  // Future steps go here, e.g. `if (fromVersion < 17) { ... }`.
  void fromVersion;

  for (const key of COLLECTION_KEYS) {
    const value = source[key];
    if (Array.isArray(value)) (data[key] as unknown[]) = value;
  }
  if (isRecord(source.settings)) {
    data.settings = { ...data.settings, ...(source.settings as Partial<AppData['settings']>) };
  }
  return { ...data, planMeta: readPlanMeta(source.planMeta) };
}

/**
 * Copies the raw stored data to {@link MIGRATION_BACKUP_KEY} before it is migrated (newer or older
 * version than the code), so an update or a rollback can never lose it silently. Never throws.
 */
export function backupBeforeMigration(storage: Storage, fromVersion: number, savedOn: string): boolean {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return false;
    const backup: MigrationBackup = { savedOn, fromVersion, toVersion: SCHEMA_VERSION, raw };
    const value = JSON.stringify(backup);
    try {
      storage.setItem(MIGRATION_BACKUP_KEY, value);
    } catch {
      // Storage full: the previous copy makes room for the new one.
      storage.removeItem(MIGRATION_BACKUP_KEY);
      storage.setItem(MIGRATION_BACKUP_KEY, value);
    }
    return true;
  } catch {
    return false;
  }
}

/** The copy taken before the last migration, if any. */
export function readMigrationBackup(storage: Storage): MigrationBackup | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(MIGRATION_BACKUP_KEY) ?? 'null');
    if (!isRecord(value)) return null;
    const { savedOn, fromVersion, toVersion, raw } = value;
    if (typeof savedOn !== 'string' || typeof fromVersion !== 'number' || typeof toVersion !== 'number' || typeof raw !== 'string')
      return null;
    return { savedOn, fromVersion, toVersion, raw };
  } catch {
    return null;
  }
}

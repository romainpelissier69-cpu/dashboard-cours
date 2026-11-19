import { COLLECTION_KEYS, createEmptyData, type AppData, type PlanMeta } from './data';

/** Bump when the persisted shape changes, and add a step in {@link migrate}. */
export const SCHEMA_VERSION = 5;

export const STORAGE_KEY = 'dashboard-cours:v1';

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
  // Future steps go here, e.g. `if (fromVersion < 6) { ... }`.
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

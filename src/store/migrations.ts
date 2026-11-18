import { COLLECTION_KEYS, createEmptyData, type AppData } from './data';

/** Bump when the persisted shape changes, and add a step in {@link migrate}. */
export const SCHEMA_VERSION = 1;

export const STORAGE_KEY = 'dashboard-cours:v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Brings persisted data from any older version to the current shape.
 * Missing collections or settings are filled with defaults; unknown keys are dropped.
 */
export function migrate(persisted: unknown, fromVersion: number): AppData {
  const source = isRecord(persisted) ? persisted : {};
  const data = createEmptyData();

  // Version 0 -> 1: initial shape. Future steps go here, e.g. `if (fromVersion < 2) { ... }`.
  void fromVersion;

  for (const key of COLLECTION_KEYS) {
    const value = source[key];
    if (Array.isArray(value)) (data[key] as unknown[]) = value;
  }
  if (isRecord(source.settings)) {
    data.settings = { ...data.settings, ...(source.settings as Partial<AppData['settings']>) };
  }
  return data;
}

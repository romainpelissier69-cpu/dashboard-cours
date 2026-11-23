import { daysBetween } from './dates';

export const BACKUP_REMINDER_DAYS = 7;

/**
 * A reminder is shown when there is data to lose and the last export is missing
 * or older than {@link BACKUP_REMINDER_DAYS} days.
 */
export function needsBackupReminder(input: { lastExportAt?: string; hasData: boolean; today: string }): boolean {
  if (!input.hasData) return false;
  if (!input.lastExportAt) return true;
  return daysBetween(input.lastExportAt, input.today) > BACKUP_REMINDER_DAYS;
}

/** Asks the browser not to evict local data. Safe to call several times. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** Whether the browser already protects local data from automatic eviction (null: unknown). */
export async function isStoragePersisted(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persisted) return null;
  try {
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

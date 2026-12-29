// Local storage usage (conception §5.4). Pure helpers, plus a reader for the real storage.

/** Browsers allow about 5 MB of localStorage per address, counted in characters or in bytes: {@link charSize}. */
export const STORAGE_QUOTA = 5 * 1024 * 1024;

/**
 * What one character takes of the quota. WebKit (Safari, and every browser of an iPhone) counts bytes, two per character
 * of our texts: about 2.5 million characters fit, half of what Chrome and Edge keep
 * (https://bugs.webkit.org/show_bug.cgi?id=245479). Those two call themselves « AppleWebKit/537.36 » for ever.
 */
export function charSize(userAgent = navigator.userAgent): 1 | 2 {
  return /AppleWebKit\/(?!537\.36)/.test(userAgent) ? 2 : 1;
}

/** Share of the quota from which Settings warns that the storage is nearly full. */
export const STORAGE_WARNING_RATIO = 0.7;

export type StorageUsage = { used: number; ratio: number; nearlyFull: boolean };

/** Space taken by `entries` (key + value lengths), compared to {@link STORAGE_QUOTA}. */
export function storageUsage(entries: Iterable<readonly [string, string]>, quota = STORAGE_QUOTA, perChar = charSize()): StorageUsage {
  let used = 0;
  for (const [key, value] of entries) used += (key.length + value.length) * perChar;
  const ratio = used / quota;
  return { used, ratio, nearlyFull: ratio >= STORAGE_WARNING_RATIO };
}

/** All key / value pairs of `storage`; empty when it cannot be read. */
export function storageEntries(storage: Storage): Array<[string, string]> {
  try {
    const entries: Array<[string, string]> = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null) entries.push([key, storage.getItem(key) ?? '']);
    }
    return entries;
  } catch {
    return [];
  }
}

/** French size label: « 350 ko », « 1,2 Mo ». */
export function formatSize(size: number): string {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} ko`;
  return `${(size / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
}

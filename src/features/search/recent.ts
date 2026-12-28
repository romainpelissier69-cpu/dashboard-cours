// The last fiches and chapters opened on this device (P2-M27), shown while the search is empty. Kept in their own
// key: never in the store, the exports nor the synchronisation. Only ids: the titles are read in the data.
export const RECENT_KEY = 'dashboard-cours:recent';
/** Kept, a few more than shown: one of them may have been deleted. */
const KEPT = 12;
/** Shown under the empty field. */
export const RECENT_SHOWN = 5;

export type RecentItem = { kind: 'fiche' | 'chapter'; id: string };

function isRecentItem(value: unknown): value is RecentItem {
  if (typeof value !== 'object' || value === null) return false;
  const { kind, id } = value as Record<string, unknown>;
  return (kind === 'fiche' || kind === 'chapter') && typeof id === 'string';
}

export function readRecent(): RecentItem[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(isRecentItem) : [];
  } catch {
    return [];
  }
}

export function rememberOpened(item: RecentItem): void {
  try {
    const others = readRecent().filter((other) => other.kind !== item.kind || other.id !== item.id);
    localStorage.setItem(RECENT_KEY, JSON.stringify([item, ...others].slice(0, KEPT)));
  } catch {
    // Private browsing or full storage: the search simply starts empty.
  }
}

/** The fiche or chapter a route shows (its page or its full-screen reading), if any. */
export function openedItem(pathname: string): RecentItem | null {
  const match = /^\/(fiches|chapitres)\/([^/]+)/.exec(pathname);
  if (!match) return null;
  try {
    return { kind: match[1] === 'fiches' ? 'fiche' : 'chapter', id: decodeURIComponent(match[2]!) };
  } catch {
    return null;
  }
}

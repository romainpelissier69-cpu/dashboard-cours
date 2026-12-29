// « N chapitres à évaluer » (P2-M27): whether the card is folded is remembered on this device only
// (its own key, out of the store, the exports and the synchronisation).
const FOLDED_KEY = 'dashboard-cours:to-rate-folded';

export function readFolded(): boolean {
  try {
    return localStorage.getItem(FOLDED_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeFolded(folded: boolean): void {
  try {
    if (folded) localStorage.setItem(FOLDED_KEY, '1');
    else localStorage.removeItem(FOLDED_KEY);
  } catch {
    // Private browsing or full storage: the card is simply open next time.
  }
}

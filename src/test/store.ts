import { createEmptyData, type AppData } from '../store/data';
import { useAppStore } from '../store/useAppStore';

/** Empties localStorage and the store, then applies `data` on top of empty defaults. */
export function resetStore(data: Partial<AppData> = {}): void {
  localStorage.clear();
  useAppStore.setState({ ...createEmptyData(), planMeta: null, past: [], ...data });
}

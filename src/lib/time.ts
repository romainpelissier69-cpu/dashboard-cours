// Times are handled as minutes since midnight. Intervals are half-open: [start, end).

export type Interval = { start: number; end: number };

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** "45 min", "2 h", "1 h 30". */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Parts of `window` not covered by any `busy` interval, in chronological order. */
export function subtractIntervals(window: Interval, busy: Interval[]): Interval[] {
  const relevant = busy
    .filter((b) => b.end > window.start && b.start < window.end)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const free: Interval[] = [];
  let cursor = window.start;
  for (const b of relevant) {
    if (b.start > cursor) free.push({ start: cursor, end: Math.min(b.start, window.end) });
    cursor = Math.max(cursor, b.end);
    if (cursor >= window.end) return free;
  }
  if (cursor < window.end) free.push({ start: cursor, end: window.end });
  return free;
}

// Three-way merge of this browser's data with the account's (P2-M15, conception §5.6). Pure.
// `base` is the last version both sides agreed on: what changed on one side only is taken without a
// question; what changed differently on both sides is a conflict that the user settles. Nothing is
// ever dropped silently: until a conflict is settled, this browser keeps its version and the account
// keeps its own.
import { wakeDayOf } from '../../lib/lifeDay';
import type { CardReview, HabitDay } from '../../lib/schemas';
import { COLLECTION_KEYS, type AppData, type CollectionKey } from '../../store/data';
import { tidyHabitDay, withoutUnknownHabits } from '../../store/lifeOperations';
import { withoutDeadline, withoutTarget } from '../../store/operations';
import { alignCardSubjects, stableStringify } from '../importer/importFormat';

/** Any item of a collection (or the settings, seen as one item). */
export type Item = { id: string } & Record<string, unknown>;

/** A collection, or the settings (merged field by field like an item). */
export type MergeScope = CollectionKey | 'settings';

export const SETTINGS_ID = 'settings';

export type ConflictReason =
  /** Both sides changed the same field differently (or added the same id with different content). */
  | 'both-changed'
  /** Deleted in this browser, changed on the account. */
  | 'deleted-here'
  /** Deleted on the account, changed in this browser. */
  | 'deleted-there';

export type Conflict = {
  /** `scope/id`, unique in a merge. */
  key: string;
  scope: MergeScope;
  id: string;
  reason: ConflictReason;
  /** This browser's version (null: deleted here). */
  local: Item | null;
  /** The account's version (null: deleted on the account). */
  remote: Item | null;
  /** Fields that differ between the two versions (empty for a deletion). */
  fields: string[];
  /** Cards that follow the choice when a fiche or a chapter was deleted on one side (P2-M28): each side's own. */
  cards?: { local: Item[]; remote: Item[] };
};

export type MergeResult = {
  /** New data of this browser: conflicts keep this browser's version. */
  merged: AppData;
  /** New content of the account: conflicts keep the account's version. */
  upload: AppData;
  conflicts: Conflict[];
  /** Items kept automatically to keep the data consistent (shown to the user, never a question). */
  notices: string[];
  /** Keys (`scope/id`) whose base must stay as it was until the conflicts are settled. */
  held: string[];
  /** Number of items of this browser that the merge changes. */
  pulled: number;
  /** Number of items of the account that the upload changes. */
  pushed: number;
};

/** Lists of ids, labels or days merged as sets (a check on one device and an uncheck on another both count): an addition on one side and a removal on the other both count. */
const SET_FIELDS: Partial<Record<MergeScope, readonly string[]>> = {
  fiches: ['tags', 'reviewedOn'],
  chapters: ['reviewedOn'],
  deadlines: ['ficheIds', 'chapterIds'],
  // P2-M23: two devices adding a photo each to the same copy keep both; a file removed on one side goes.
  copies: ['files', 'chapterIds'],
  // P2-M30: each device checks its own habits.
  habitDays: ['done', 'skipped'],
};

/** Dates where the latest one is right whatever the side (« révisée le », « mis à jour le »). */
const LATEST_FIELDS: Partial<Record<MergeScope, readonly string[]>> = {
  fiches: ['lastReviewedAt'],
  chapters: ['lastReviewedAt'],
  teachers: ['updatedAt'],
  studentProfiles: ['updatedAt'],
  // P2-M30: « Je vais dormir » pressed on two devices.
  settings: ['nightStartedAt'],
};

/**
 * Fields that only make sense together (P2-M28): one side's pair is taken or kept as a whole. Mixing them could
 * give an item both a fiche and a chapter, which the format refuses.
 */
const PAIRED_FIELDS: Partial<Record<MergeScope, readonly [string, string]>> = {
  cards: ['ficheId', 'chapterId'],
  studySessions: ['ficheId', 'chapterId'],
};

/** Describes this browser only: never compared, never a conflict (the local value is kept). */
const LOCAL_ONLY_FIELDS: Partial<Record<MergeScope, readonly string[]>> = {
  settings: ['lastExportAt'],
};

/** One entry per day, typed a bit at a time (P2-M30): a field given on one device only is not a question. */
const DAILY_SCOPES: readonly MergeScope[] = ['sleepLogs', 'screenTimeLogs', 'trainingLogs', 'moodLogs'];

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined || a === null || b === null) return false;
  return stableStringify(a) === stableStringify(b);
}

/** Items compared without the fields that describe this browser only. */
function comparableItem(scope: MergeScope, item: Item | null): Item | null {
  const localOnly = LOCAL_ONLY_FIELDS[scope];
  if (!item || !localOnly) return item;
  const copy = { ...item };
  for (const field of localOnly) delete copy[field];
  return copy;
}

function sameItem(scope: MergeScope, a: Item | null, b: Item | null): boolean {
  if (a === null || b === null) return a === b;
  return same(comparableItem(scope, a), comparableItem(scope, b));
}

function mergeSet(base: unknown, local: unknown, remote: unknown): unknown {
  const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  const inBase = new Set(asList(base).map((value) => stableStringify(value)));
  const inRemote = new Set(asList(remote).map((value) => stableStringify(value)));
  const result: unknown[] = [];
  const seen = new Set<string>();
  const add = (value: unknown) => {
    const text = stableStringify(value);
    if (!seen.has(text)) {
      seen.add(text);
      result.push(value);
    }
  };
  // Kept unless the account removed it; then what the account added.
  for (const value of asList(local)) if (!inBase.has(stableStringify(value)) || inRemote.has(stableStringify(value))) add(value);
  for (const value of asList(remote)) if (!inBase.has(stableStringify(value))) add(value);
  if (result.length === 0 && (local === undefined || remote === undefined)) return undefined;
  return result;
}

function latest(local: unknown, remote: unknown): unknown {
  if (typeof local !== 'string') return remote;
  if (typeof remote !== 'string') return local;
  return local >= remote ? local : remote;
}

/**
 * The learning state of a card (P2-M28) is taken as a whole, never field by field, and is never a question: the
 * latest answer, then the most answers, then the least known. The last two comparisons only make the result
 * the same whichever device merges.
 */
export function latestReview(a: CardReview | undefined, b: CardReview | undefined): CardReview | undefined {
  if (!a || !b) return a ?? b;
  if (a.lastOn !== b.lastOn) return a.lastOn > b.lastOn ? a : b;
  if (a.count !== b.count) return a.count > b.count ? a : b;
  if (a.step !== b.step) return a.step < b.step ? a : b;
  if (a.dueOn !== b.dueOn) return a.dueOn < b.dueOn ? a : b;
  return a.lapses >= b.lapses ? a : b;
}

/**
 * Minutes counted by themselves (P2-M28), changed on both sides: only one device extends such a session, so a
 * lower value is a correction made by hand elsewhere, and wins. Merging twice gives the same result.
 */
function mergeAutoMinutes(base: unknown, local: unknown, remote: unknown): unknown {
  const b = typeof base === 'number' ? base : 0;
  const l = Number(local);
  const r = Number(remote);
  if (l < b || r < b) return Math.min(l, r);
  return Math.max(l, r);
}

/** What a card goes with (`scope/id`, like a conflict): its fiche, else its chapter, else its subject. */
function cardOwner(card: Item): string {
  if (typeof card.ficheId === 'string') return `fiches/${card.ficheId}`;
  if (typeof card.chapterId === 'string') return `chapters/${card.chapterId}`;
  return `subjects/${String(card.subjectId)}`;
}

/** Same question, answer and origin: an answer given, a card set aside or a fiche moved to another subject do not count. */
function sameCardText(a: Item, b: Item): boolean {
  const text = (card: Item) => [card.front, card.back, card.ficheId ?? null, card.chapterId ?? null];
  return same(text(a), text(b));
}

/** Owners to which cards were added, or whose cards were rewritten, on one side since the base. */
function ownersWithNewCards(base: AppData | null, side: AppData): Set<string> {
  const before = byId(base ? itemsOf(base, 'cards') : []);
  const owners = new Set<string>();
  for (const card of itemsOf(side, 'cards')) {
    const old = before.get(card.id);
    if (!old || !sameCardText(card, old)) owners.add(cardOwner(card));
  }
  return owners;
}

type FieldMerge = { local: Item; remote: Item; fields: string[] };

/** Field by field: what one side changed is taken; the same field changed differently is a conflict. */
function mergeFields(scope: MergeScope, base: Item | null, local: Item, remote: Item): FieldMerge {
  const keys = new Set([...Object.keys(local), ...Object.keys(remote), ...(base ? Object.keys(base) : [])]);
  const outLocal: Record<string, unknown> = {};
  const outRemote: Record<string, unknown> = {};
  const fields: string[] = [];
  const pair = PAIRED_FIELDS[scope];
  if (pair) {
    const of = (item: Item | null) => Object.fromEntries(pair.filter((key) => item?.[key] !== undefined).map((key) => [key, item![key]]));
    const taken = same(of(local), of(remote)) || (base && same(of(remote), of(base))) ? of(local) : base && same(of(local), of(base)) ? of(remote) : null;
    Object.assign(outLocal, taken ?? of(local));
    Object.assign(outRemote, taken ?? of(remote));
    if (!taken) fields.push(...pair.filter((key) => !same(local[key], remote[key]) && (local[key] !== undefined || remote[key] !== undefined)));
  }
  for (const key of [...keys].sort()) {
    if (pair?.includes(key)) continue;
    const b = base?.[key];
    const l = local[key];
    const r = remote[key];
    let both: unknown;
    let conflict = false;
    if (LOCAL_ONLY_FIELDS[scope]?.includes(key)) both = l;
    else if (same(l, r) || (l === undefined && r === undefined)) both = l;
    else if (base && (same(l, b) || (l === undefined && b === undefined))) both = r;
    else if (base && (same(r, b) || (r === undefined && b === undefined))) both = l;
    else if (SET_FIELDS[scope]?.includes(key)) both = mergeSet(b, l, r);
    else if (LATEST_FIELDS[scope]?.includes(key)) both = latest(l, r);
    // Habits (P2-M30): « Commencer » pressed on two devices counts from the first day; the place in the list is never a question.
    else if (scope === 'habits' && key === 'from') both = String(l) <= String(r) ? l : r;
    else if (scope === 'habits' && key === 'order') both = l;
    else if (!base && (DAILY_SCOPES.includes(scope) || key === 'firstName') && (l === undefined || r === undefined)) both = l ?? r;
    else if (scope === 'revisionTasks') both = key === 'done' ? l === true || r === true : l;
    // Cards (P2-M28): only a text rewritten on both sides is a question. The subject follows the fiche (`repairReferences`).
    else if (scope === 'cards' && key === 'review') both = latestReview(l as CardReview | undefined, r as CardReview | undefined);
    else if (scope === 'cards' && key === 'suspended') both = l === true || r === true ? true : undefined;
    else if (scope === 'cards' && key === 'subjectId') both = l;
    else if (scope === 'studySessions' && key === 'durationMin' && local.auto === true && remote.auto === true) both = mergeAutoMinutes(b, l, r);
    else conflict = true;
    if (conflict) {
      fields.push(key);
      if (l !== undefined) outLocal[key] = l;
      if (r !== undefined) outRemote[key] = r;
    } else if (both !== undefined) {
      outLocal[key] = both;
      outRemote[key] = both;
    }
  }
  return { local: outLocal as Item, remote: outRemote as Item, fields };
}

/**
 * The checks of a day (P2-M30) are never a question, even when one side cleared its last check (no entry left) while
 * the other one checked something: both changes count.
 */
function mergeHabitDay(b: Item | null, l: Item | null, r: Item | null): Item | null {
  const known = (l ?? r ?? b)!;
  const empty: Item = { id: known.id, date: known.date, done: [] };
  const merged = mergeFields('habitDays', b ?? empty, l ?? empty, r ?? empty).local;
  return tidyHabitDay(merged as unknown as HabitDay) as unknown as Item | null;
}

type ItemMerge = { local: Item | null; remote: Item | null; conflict: Conflict | null };

/** Deleted on one side, changed on the other: each side keeps its own until the user's choice. */
function deletionConflict(scope: MergeScope, id: string, l: Item | null, r: Item | null): ItemMerge {
  return { local: l, remote: r, conflict: { key: `${scope}/${id}`, scope, id, reason: l ? 'deleted-there' : 'deleted-here', local: l, remote: r, fields: [] } };
}

function mergeItem(scope: MergeScope, id: string, hasBase: boolean, b: Item | null, l: Item | null, r: Item | null): ItemMerge {
  const agreed = (item: Item | null): ItemMerge => ({ local: item, remote: item, conflict: null });
  if (sameItem(scope, l, r)) return agreed(l);
  if (hasBase && sameItem(scope, l, b)) return agreed(r);
  if (hasBase && sameItem(scope, r, b)) return agreed(l);
  const key = `${scope}/${id}`;
  if (scope === 'habitDays') return agreed(mergeHabitDay(b, l, r));
  if (l && r) {
    // A real value always wins over « estimé » (P2-M30); between two averages, either will do.
    if (scope === 'sleepLogs' || scope === 'screenTimeLogs') {
      if (l.estimated === true) return agreed(r.estimated === true ? l : r);
      if (r.estimated === true) return agreed(l);
    }
    const fields = mergeFields(scope, hasBase ? b : null, l, r);
    if (fields.fields.length === 0) return agreed(fields.local);
    return { local: fields.local, remote: fields.remote, conflict: { key, scope, id, reason: 'both-changed', local: fields.local, remote: fields.remote, fields: fields.fields } };
  }
  // Present on one side only and unknown to the base: added there, kept.
  if (!hasBase || !b) return agreed(l ?? r);
  // Deleted on one side, changed on the other. Planner sessions are derived data: the changed one is kept.
  const changed = (l ?? r)!;
  if (scope === 'revisionTasks') return agreed(changed);
  // A card only answered elsewhere, or time counted by itself there, is not worth a question: the deletion stands.
  if (scope === 'cards' && sameCardText(changed, b)) return agreed(null);
  if (scope === 'studySessions' && changed.auto === true) return agreed(null);
  return deletionConflict(scope, id, l, r);
}

function byId(items: readonly Item[]): Map<string, Item> {
  return new Map(items.map((item) => [item.id, item]));
}

function itemsOf(data: AppData, key: CollectionKey): Item[] {
  return data[key] as unknown as Item[];
}

function settingsItem(data: AppData): Item {
  return { ...(data.settings as unknown as Record<string, unknown>), id: SETTINGS_ID };
}

function settingsOf(item: Item | null, fallback: AppData['settings']): AppData['settings'] {
  if (!item) return fallback;
  const { id: _id, ...settings } = item;
  void _id;
  return settings as AppData['settings'];
}

function onePerDay<T extends { date: string; estimated?: true }>(items: T[]): T[] {
  const kept = new Map<string, T>();
  for (const item of items) {
    const first = kept.get(item.date);
    if (!first || (first.estimated && !item.estimated)) kept.set(item.date, item);
  }
  return kept.size === items.length ? items : items.filter((item) => kept.get(item.date) === item);
}

function oneHabitDayPerDate(days: HabitDay[]): HabitDay[] {
  const byDate = new Map<string, HabitDay>();
  for (const day of days) {
    const first = byDate.get(day.date);
    byDate.set(day.date, first ? { ...first, done: [...first.done, ...day.done], skipped: [...(first.skipped ?? []), ...(day.skipped ?? [])] } : day);
  }
  if (byDate.size === days.length) return days;
  return [...byDate.values()].flatMap((day) => tidyHabitDay(day) ?? []);
}

/** Keeps the merged data consistent: what an item still points to must exist (conception §5.2). */
function repairReferences(data: AppData, sources: AppData[]): { data: AppData; restored: Item[] } {
  const next = { ...data } as AppData;
  const subjectIds = new Set(next.subjects.map((s) => s.id));
  const restored: Item[] = [];
  // A card goes with its fiche, or with its chapter (P2-M28), and has the same subject.
  const owners = new Set([...next.fiches.map((f) => `fiches/${f.id}`), ...next.chapters.map((c) => `chapters/${c.id}`)]);
  next.cards = alignCardSubjects(
    next.cards.filter((c) => (c.ficheId === undefined && c.chapterId === undefined) || owners.has(cardOwner(c))),
    next.fiches,
    next.chapters,
  );
  // A subject deleted on one side and still used on the other (e.g. a fiche added meanwhile) is kept.
  const needed = [
    ...next.teachers,
    ...next.chapters,
    ...next.fiches,
    ...next.cards,
    ...next.deadlines,
    // A subject deleted elsewhere does not come back for a few minutes counted by themselves (P2-M28).
    ...next.studySessions.filter((session) => !session.auto),
    ...next.studentProfiles,
    ...next.copies,
    ...next.grades,
  ].map((item) => item.subjectId);
  for (const subjectId of needed) {
    if (subjectIds.has(subjectId)) continue;
    const found = sources.map((source) => source.subjects.find((s) => s.id === subjectId)).find(Boolean);
    if (!found) continue;
    subjectIds.add(subjectId);
    next.subjects = [...next.subjects, found];
    restored.push(found as unknown as Item);
  }
  next.teachers = next.teachers.filter((t) => subjectIds.has(t.subjectId));
  next.chapters = next.chapters.filter((c) => subjectIds.has(c.subjectId));
  next.fiches = next.fiches.filter((f) => subjectIds.has(f.subjectId));
  next.cards = next.cards.filter((c) => subjectIds.has(c.subjectId));
  next.deadlines = next.deadlines.filter((d) => subjectIds.has(d.subjectId));
  next.studySessions = next.studySessions.filter((session) => subjectIds.has(session.subjectId));
  next.studentProfiles = next.studentProfiles.filter((p) => subjectIds.has(p.subjectId));
  next.copies = next.copies.filter((c) => subjectIds.has(c.subjectId));
  next.grades = next.grades.filter((g) => subjectIds.has(g.subjectId));

  // Optional links are cleared, as a deletion does it.
  const teacherIds = new Set(next.teachers.map((t) => t.id));
  const chapterIds = new Set(next.chapters.map((c) => c.id));
  const ficheIds = new Set(next.fiches.map((f) => f.id));
  next.subjects = next.subjects.map((s) => {
    if (!s.teacherId || teacherIds.has(s.teacherId)) return s;
    const { teacherId: _t, ...rest } = s;
    void _t;
    return rest;
  });
  next.fiches = next.fiches.map((f) => {
    if (f.chapterId === undefined || chapterIds.has(f.chapterId)) return f;
    const { chapterId: _c, ...rest } = f;
    void _c;
    return rest;
  });
  next.deadlines = next.deadlines.map((d) => {
    const keptFiches = d.ficheIds.filter((id) => ficheIds.has(id));
    const keptChapters = d.chapterIds?.filter((id) => chapterIds.has(id));
    if (keptFiches.length === d.ficheIds.length && keptChapters?.length === d.chapterIds?.length) return d;
    return { ...d, ficheIds: keptFiches, ...(keptChapters !== undefined ? { chapterIds: keptChapters } : {}) };
  });
  const dropSubject = <T extends { subjectId?: string }>(item: T): T => {
    if (item.subjectId === undefined || subjectIds.has(item.subjectId)) return item;
    const { subjectId: _s, ...rest } = item;
    void _s;
    return rest as T;
  };
  // A study session keeps its time when its fiche or chapter is gone (P2-M18), as `deleteFiche` does.
  next.studySessions = next.studySessions.map((session) =>
    (session.ficheId !== undefined && !ficheIds.has(session.ficheId)) || (session.chapterId !== undefined && !chapterIds.has(session.chapterId))
      ? withoutTarget(session)
      : session,
  );
  // A copy keeps its grade and files when its deadline or a chapter is gone (P2-M23), as the deletions do.
  const liveDeadlineIds = new Set(next.deadlines.map((d) => d.id));
  next.copies = next.copies.map((copy) => {
    let result = copy;
    if (result.deadlineId !== undefined && !liveDeadlineIds.has(result.deadlineId)) result = withoutDeadline(result);
    if (result.chapterIds && result.chapterIds.some((id) => !chapterIds.has(id)))
      result = { ...result, chapterIds: result.chapterIds.filter((id) => chapterIds.has(id)) };
    return result;
  });
  // Two devices that each created the profile of a subject under another id (imported): the first one stays.
  const profiled = new Set<string>();
  next.studentProfiles = next.studentProfiles.filter((p) => !profiled.has(p.subjectId) && profiled.add(p.subjectId));
  // A grade keeps its value when its deadline is gone (P2-M10), as the deletion does.
  next.grades = next.grades.map((grade) => (grade.deadlineId !== undefined && !liveDeadlineIds.has(grade.deadlineId) ? withoutDeadline(grade) : grade));
  // One night and one screen time per day (P2-M10): ids are fixed per day, so only an imported entry under another id can double a day; the first one stays.
  next.sleepLogs = onePerDay(next.sleepLogs);
  next.screenTimeLogs = onePerDay(next.screenTimeLogs);
  next.moodLogs = onePerDay(next.moodLogs);
  // The checks of a day under two ids are put together; checks of unknown habits go (P2-M30).
  next.habitDays = oneHabitDayPerDate(next.habitDays);
  next.habitDays = withoutUnknownHabits(next).habitDays;
  // A night already saved for that morning closes the open one (P2-M30).
  const open = next.settings.nightStartedAt;
  if (open !== undefined && next.sleepLogs.some((l) => l.date === wakeDayOf(open) && !l.estimated)) {
    const { nightStartedAt: _night, ...settings } = next.settings;
    void _night;
    next.settings = settings;
  }
  next.busySlots = next.busySlots.map(dropSubject);
  next.events = next.events.map(dropSubject);

  // Derived items go with what they depend on.
  const deadlineIds = new Set(next.deadlines.map((d) => d.id));
  next.revisionTasks = next.revisionTasks.filter(
    (t) =>
      deadlineIds.has(t.deadlineId) && (t.ficheId === undefined || ficheIds.has(t.ficheId)) && (t.chapterId === undefined || chapterIds.has(t.chapterId)),
  );
  const slotIds = new Set(next.busySlots.map((b) => b.id));
  next.slotExceptions = next.slotExceptions.filter((e) => slotIds.has(e.slotId));
  return { data: next, restored };
}

/**
 * Merges this browser's data (`local`) with the account's (`remote`). `base` is the last version both
 * agreed on; without it (lost, or never linked), nothing is deleted: what exists on one side only is
 * kept, and every difference is a conflict.
 */
export function mergeData(base: AppData | null, local: AppData, remote: AppData): MergeResult {
  const hasBase = base !== null;
  const merged = { ...local } as AppData;
  const upload = { ...remote } as AppData;
  const conflicts: Conflict[] = [];
  const held: string[] = [];
  const newCards = { local: ownersWithNewCards(base, local), remote: ownersWithNewCards(base, remote) };

  // Cards come after the subjects, chapters and fiches in COLLECTION_KEYS: what they go with is settled first.
  for (const key of COLLECTION_KEYS) {
    const b = byId(base ? itemsOf(base, key) : []);
    const l = byId(itemsOf(local, key));
    const r = byId(itemsOf(remote, key));
    // Same order on both sides: this browser's, then what only the account has.
    const ids = [...l.keys(), ...[...r.keys()].filter((id) => !l.has(id))];
    const outLocal: Item[] = [];
    const outRemote: Item[] = [];
    const waiting = new Map(key === 'cards' ? conflicts.filter((c) => c.reason !== 'both-changed').map((c) => [c.key, c]) : []);
    for (const id of ids) {
      const li = l.get(id) ?? null;
      const ri = r.get(id) ?? null;
      const owner = waiting.size ? (waiting.get(cardOwner((li ?? ri)!)) ?? waiting.get(cardOwner((ri ?? li)!))) : undefined;
      if (owner) {
        // Its fiche was deleted on one side and waits for the user's choice: the card waits with it.
        owner.cards ??= { local: [], remote: [] };
        if (li) owner.cards.local.push(li);
        if (ri) owner.cards.remote.push(ri);
        if (li) outLocal.push(li);
        if (ri) outRemote.push(ri);
        held.push(`cards/${id}`);
        continue;
      }
      let result = mergeItem(key, id, hasBase, b.get(id) ?? null, li, ri);
      // A fiche deleted here while cards were written for it elsewhere: a question, not a silent loss (P2-M28).
      if ((key === 'fiches' || key === 'chapters') && b.has(id) && !result.conflict && (li === null) !== (ri === null)) {
        if ((li ? newCards.local : newCards.remote).has(`${key}/${id}`)) result = deletionConflict(key, id, li, ri);
      }
      if (result.local) outLocal.push(result.local);
      if (result.remote) outRemote.push(result.remote);
      if (result.conflict) conflicts.push(result.conflict);
    }
    (merged as Record<CollectionKey, Item[]>)[key] = outLocal;
    (upload as Record<CollectionKey, Item[]>)[key] = outRemote;
  }

  const settings = mergeItem('settings', SETTINGS_ID, hasBase, base ? settingsItem(base) : null, settingsItem(local), settingsItem(remote));
  // This browser's own fields (date of the last export) stay as they are here.
  const localOnly = (item: Item | null): Item | null => {
    if (!item) return item;
    const copy = { ...item };
    for (const field of LOCAL_ONLY_FIELDS.settings ?? []) {
      const value = (local.settings as Record<string, unknown>)[field];
      if (value === undefined) delete copy[field];
      else copy[field] = value;
    }
    return copy;
  };
  merged.settings = settingsOf(localOnly(settings.local), local.settings);
  upload.settings = settingsOf(localOnly(settings.remote), remote.settings);
  if (settings.conflict) conflicts.push(settings.conflict);

  const sources = [local, ...(base ? [base] : []), remote];
  const repairedLocal = repairReferences(merged, sources);
  const repairedUpload = repairReferences(upload, sources);
  // A kept subject goes back to its place, so that the same data always comes out in the same order.
  const order = new Map<string, number>();
  for (const source of sources) for (const subject of source.subjects) if (!order.has(subject.id)) order.set(subject.id, order.size);
  const inOrder = (list: AppData['subjects']) => [...list].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  if (repairedLocal.restored.length) repairedLocal.data.subjects = inOrder(repairedLocal.data.subjects);
  if (repairedUpload.restored.length) repairedUpload.data.subjects = inOrder(repairedUpload.data.subjects);
  const notices: string[] = [];
  held.push(...conflicts.map((c) => c.key));
  const uploaded = new Set(repairedUpload.restored.map((s) => s.id));
  for (const subject of repairedLocal.restored) {
    notices.push(`Matière « ${String(subject.name)} » gardée : des éléments de cette matière ont été ajoutés ou modifiés ailleurs.`);
    // Kept here only because of a conflict: it stays as it was on the account until the conflict is settled.
    if (!uploaded.has(subject.id)) held.push(`subjects/${subject.id}`);
  }
  for (const subject of repairedUpload.restored) {
    if (!repairedLocal.restored.some((s) => s.id === subject.id)) {
      notices.push(`Matière « ${String(subject.name)} » gardée : des éléments de cette matière ont été ajoutés ou modifiés ailleurs.`);
    }
  }
  // Time counted by itself on a subject deleted here but kept on the account by a conflict (P2-M28): it waits there,
  // instead of being taken for a deletion at the next synchronisation.
  const sessionsHere = new Set(repairedLocal.data.studySessions.map((s) => s.id));
  for (const session of repairedUpload.data.studySessions) if (session.auto && !sessionsHere.has(session.id)) held.push(`studySessions/${session.id}`);
  return {
    merged: repairedLocal.data,
    upload: repairedUpload.data,
    conflicts,
    notices,
    held,
    pulled: countChanges(local, repairedLocal.data),
    pushed: countChanges(remote, repairedUpload.data),
  };
}

/** Number of items (and the settings, as one) that differ between two copies of the data. */
export function countChanges(before: AppData, after: AppData): number {
  let count = sameItem('settings', settingsItem(before), settingsItem(after)) ? 0 : 1;
  for (const key of COLLECTION_KEYS) {
    const old = byId(itemsOf(before, key));
    const now = byId(itemsOf(after, key));
    for (const [id, item] of now) if (!sameItem(key, old.get(id) ?? null, item)) count += 1;
    for (const id of old.keys()) if (!now.has(id)) count += 1;
  }
  return count;
}

function splitKey(key: string): { scope: MergeScope; id: string } {
  const slash = key.indexOf('/');
  return { scope: key.slice(0, slash) as MergeScope, id: key.slice(slash + 1) };
}

function withItem(data: AppData, scope: MergeScope, id: string, item: Item | null): AppData {
  if (scope === 'settings') return { ...data, settings: settingsOf(item, data.settings) };
  const list = itemsOf(data, scope);
  const index = list.findIndex((existing) => existing.id === id);
  let next: Item[];
  if (item === null) next = list.filter((existing) => existing.id !== id);
  else if (index === -1) next = [...list, item];
  else next = list.map((existing, i) => (i === index ? item : existing));
  return { ...data, [scope]: next } as AppData;
}

function findItem(data: AppData, scope: MergeScope, id: string): Item | null {
  if (scope === 'settings') return settingsItem(data);
  return itemsOf(data, scope).find((item) => item.id === id) ?? null;
}

/**
 * The base to keep once `server` holds the account's content: the account's version, except for the
 * items still in conflict, which keep their previous base (so they stay in conflict until settled).
 */
export function nextBase(previous: AppData | null, server: AppData, held: readonly string[], conflicts: readonly Conflict[] = []): AppData {
  let result = server;
  for (const key of held) {
    const { scope, id } = splitKey(key);
    if (scope === 'settings') {
      if (previous) {
        result = { ...result, settings: previous.settings };
      } else {
        // No previous base: the fields in conflict get a value neither side has.
        const fields = conflicts.find((c) => c.key === key)?.fields ?? [];
        const settings = { ...result.settings } as Record<string, unknown>;
        for (const field of fields) settings[field] = null;
        result = { ...result, settings: settings as AppData['settings'] };
      }
      continue;
    }
    result = withItem(result, scope, id, previous ? findItem(previous, scope, id) : null);
  }
  return result;
}

/** An item with some fields of another version of it (a field that version does not have goes). */
function withFields(item: Item, version: Item, fields: readonly string[]): Item {
  const next = { ...item };
  for (const field of fields) {
    if (version[field] === undefined) delete next[field];
    else next[field] = version[field];
  }
  return next;
}

/** The data with the account's cards for the fiche (or chapter) of a deletion conflict (P2-M28). */
function withCardsOf(data: AppData, conflict: Conflict): AppData {
  if (!conflict.cards) return data;
  const theirs = conflict.cards.remote;
  const replaced = new Set(theirs.map((card) => card.id));
  const others = itemsOf(data, 'cards').filter((card) => cardOwner(card) !== conflict.key && !replaced.has(card.id));
  return { ...data, cards: [...others, ...theirs] as unknown as AppData['cards'] };
}

export type ConflictChoice = 'local' | 'remote' | 'both';

/** « Garder les deux » makes a copy: only for items that hold a text of their own. */
export function canKeepBoth(conflict: Conflict): boolean {
  return (conflict.scope === 'fiches' || conflict.scope === 'chapters') && conflict.local !== null && conflict.remote !== null;
}

/**
 * Settles a conflict. The chosen version goes into this browser's data; the base takes the account's
 * version, so the next synchronisation sends the choice without asking again. Keeping this browser's
 * version leaves its data as it is now (a change made since the conflict appeared is kept). The cards of a
 * fiche deleted on one side follow the choice; a card only takes the fields in conflict, never an older state.
 */
export function resolveConflict(
  local: AppData,
  base: AppData,
  conflict: Conflict,
  choice: ConflictChoice,
  makeId: (label: string) => string,
): { local: AppData; base: AppData } {
  const nextBaseData = withCardsOf(withItem(base, conflict.scope, conflict.id, conflict.remote), conflict);
  if (choice === 'remote') {
    const here = conflict.scope === 'cards' && conflict.remote ? findItem(local, 'cards', conflict.id) : null;
    const taken = here ? withFields(here, conflict.remote!, conflict.fields) : conflict.remote;
    return { local: withCardsOf(withItem(local, conflict.scope, conflict.id, taken), conflict), base: nextBaseData };
  }
  let nextLocal = local;
  if (choice === 'both' && canKeepBoth(conflict) && conflict.remote) {
    const title = `${String(conflict.remote.title)} (autre appareil)`;
    const copyId = makeId(title);
    nextLocal = withItem(nextLocal, conflict.scope, copyId, { ...conflict.remote, id: copyId, title });
  }
  return { local: nextLocal, base: nextBaseData };
}

/**
 * Items present on the account that `upload` would delete (a large number asks for a confirmation). The cards of a
 * deleted fiche are not counted (P2-M28): deleting one fiche stays one deletion.
 */
export function countDeletions(remote: AppData, upload: AppData): number {
  let count = 0;
  const owners = new Set((['subjects', 'chapters', 'fiches'] as const).flatMap((key) => itemsOf(upload, key).map((item) => `${key}/${item.id}`)));
  for (const key of COLLECTION_KEYS) {
    const kept = new Set(itemsOf(upload, key).map((item) => item.id));
    count += itemsOf(remote, key).filter((item) => !kept.has(item.id) && (key !== 'cards' || owners.has(cardOwner(item)))).length;
  }
  return count;
}

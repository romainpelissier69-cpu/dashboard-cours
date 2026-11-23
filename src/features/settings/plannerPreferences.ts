// Planner preferences (P2-M6) ↔ form fields. Pure functions, no React.
import type { Settings } from '../../lib/schemas';

/** Text fields of the form (empty = preference not used) and the missed sessions checkbox. */
export type PreferenceDraft = {
  dayStartWeekend: string;
  breakMin: string;
  afterSportMin: string;
  preferredStart: string;
  preferredEnd: string;
  replanMissed: boolean;
};

type Preferences = Pick<Settings, 'dayStartWeekend' | 'breakMin' | 'afterSportMin' | 'preferredWindow' | 'replanMissed'>;

export function preferencesToDraft(settings: Settings): PreferenceDraft {
  return {
    dayStartWeekend: settings.dayStartWeekend ?? '',
    breakMin: settings.breakMin ? String(settings.breakMin) : '',
    afterSportMin: settings.afterSportMin ? String(settings.afterSportMin) : '',
    preferredStart: settings.preferredWindow?.start ?? '',
    preferredEnd: settings.preferredWindow?.end ?? '',
    replanMissed: settings.replanMissed === true,
  };
}

/** Minutes typed in a field: empty or 0 means "not used". */
function minutes(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const number = Number(value);
  return number === 0 ? undefined : number;
}

/**
 * Preferences to save. Every key is present: `undefined` clears a preference that was emptied.
 * A half-filled preferred window is kept as is, so that validation can point at the empty field.
 */
export function preferencesFromDraft(draft: PreferenceDraft): Preferences {
  const hasWindow = draft.preferredStart !== '' || draft.preferredEnd !== '';
  return {
    dayStartWeekend: draft.dayStartWeekend || undefined,
    breakMin: minutes(draft.breakMin),
    afterSportMin: minutes(draft.afterSportMin),
    preferredWindow: hasWindow ? { start: draft.preferredStart, end: draft.preferredEnd } : undefined,
    replanMissed: draft.replanMissed || undefined,
  };
}

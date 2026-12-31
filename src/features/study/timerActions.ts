// What the timer buttons do: change the timer of this device, and turn it into a study session on stop.
import { newId } from '../../lib/ids';
import { todayLocal } from '../../lib/dates';
import { showToast } from '../../ui/toast';
import { useAppStore } from '../../store/useAppStore';
import { offersPracticeRating, kindOfSubject } from '../mastery/mastery';
import { useRatingPrompt } from '../mastery/ratingPrompt';
import { isReviewedOn } from '../revisions/revisions';
import { formatDuration } from './study';
import {
  elapsedMs,
  fitSession,
  needsConfirmation,
  pauseTimer,
  resumeTimer,
  retargetTimer,
  startTimer,
  timerToSession,
  toMinutesSpent,
  type TimerTarget,
} from './timer';
import { getStudyTimer, setStudyTimer } from './useStudyTimer';

export function startStudy(target: TimerTarget): void {
  setStudyTimer(startTimer(target, Date.now()));
}

/** Another subject, type or chapter for the work under way. */
export function changeStudy(target: TimerTarget): void {
  const timer = getStudyTimer();
  if (timer) setStudyTimer(retargetTimer(timer, target));
}

export function pauseStudy(): void {
  const timer = getStudyTimer();
  if (timer) setStudyTimer(pauseTimer(timer, Date.now()));
}

export function resumeStudy(): void {
  const timer = getStudyTimer();
  if (timer) setStudyTimer(resumeTimer(timer, Date.now()));
}

/** Stops without saving anything. */
export function discardStudy(): void {
  setStudyTimer(null);
}

export type StopOutcome = 'saved' | 'too-short' | 'gone' | { confirm: number };

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

/**
 * Stops the timer. Over 4 hours, the timer is paused and `{ confirm: minutes }` asks to confirm or correct
 * the duration first (call again with `minutes`). Otherwise the session is saved and the timer cleared.
 */
export function stopStudy(minutes?: number): StopOutcome {
  const timer = getStudyTimer();
  if (!timer) return 'gone';
  const now = Date.now();
  const paused = pauseTimer(timer, now);
  const duration = minutes ?? toMinutesSpent(elapsedMs(paused, now));
  if (minutes === undefined && needsConfirmation(duration)) {
    setStudyTimer(paused);
    return { confirm: duration };
  }
  const store = useAppStore.getState();
  const made = timerToSession(paused, now, newId('session'), duration);
  const session = made && fitSession(made, store);
  setStudyTimer(null);
  if (!made) {
    showToast('Moins d’une minute : rien n’est enregistré.');
    return 'too-short';
  }
  if (!session) {
    showToast('La matière a été supprimée : le temps n’est pas enregistré.');
    return 'gone';
  }
  store.upsertStudySession(session);
  const subject = store.subjects.find((s) => s.id === session.subjectId)?.name ?? 'Révision';
  const message = `${subject} : ${formatDuration(session.durationMin)} enregistrée${session.durationMin > 1 ? 's' : ''}`;
  const today = todayLocal();
  const fiche = session.ficheId ? store.fiches.find((f) => f.id === session.ficheId) : undefined;
  const chapter = session.chapterId ? store.chapters.find((c) => c.id === session.chapterId) : undefined;
  const target = fiche ? { kind: 'fiche' as const, item: fiche } : chapter ? { kind: 'chapter' as const, item: chapter } : undefined;
  if (target && !isReviewedOn(target.item, today)) {
    // Never automatic (P2-M18): one tap checks the fiche or chapter as revised today.
    showToast(message, {
      label: `Cocher ${target.kind === 'fiche' ? 'la fiche' : 'le chapitre'}`,
      run: () => useAppStore.getState().setReviewed(target.kind, target.item.id, true),
    });
  } else showToast(message, undoAction);
  // A practice exam of a literary subject is rated right away (the dialog can be left for later).
  if (session.type === 'entrainement' && offersPracticeRating(kindOfSubject(session.subjectId, store.subjects))) {
    useRatingPrompt.getState().ask(session.id);
  }
  return 'saved';
}

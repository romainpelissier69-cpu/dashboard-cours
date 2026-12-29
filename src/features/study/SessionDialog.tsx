import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { useDismiss } from '../../ui/useDismiss';
import { todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { type Level, type StudySession, type StudyType } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { announceRating } from '../mastery/practiceActions';
import { kindOfSubject, offersPracticeRating, withRating } from '../mastery/mastery';
import { PracticeRatingFields } from '../mastery/PracticeRatingFields';
import { sortSubjects } from '../subjects/subjects';
import { decodeTarget, encodeTarget, formatDuration, manualStart, MANUAL_STUDY_TYPES, STUDY_TYPE_LABELS } from './study';
import { TargetSelect } from './TargetSelect';
import { MAX_SESSION_MIN } from './timer';

const QUICK_DURATIONS = [15, 30, 45, 60, 90];
const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

type Props = {
  session?: StudySession;
  defaultSubjectId?: string;
  /** Target proposed for a new session (`chapter:<id>` or `fiche:<id>`) and its type. */
  defaultTarget?: string;
  defaultType?: StudyType;
  onClose: () => void;
};

/** Manual entry of forgotten revision time, or correction of a session (date, duration, subject, target, type). */
export function SessionDialog({ session, defaultSubjectId, defaultTarget, defaultType, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  const subjects = sortSubjects(useAppStore((s) => s.subjects));
  const upsert = useAppStore((s) => s.upsertStudySession);
  const remove = useAppStore((s) => s.deleteStudySession);
  const today = todayLocal();
  const [date, setDate] = useState(session?.date ?? today);
  const [minutes, setMinutes] = useState(String(session?.durationMin ?? 30));
  const [subjectId, setSubjectId] = useState(session?.subjectId ?? defaultSubjectId ?? subjects[0]?.id ?? '');
  const [target, setTarget] = useState(session ? encodeTarget(session) : (defaultTarget ?? ''));
  const [type, setType] = useState<StudyType>(session?.type ?? defaultType ?? 'cours');
  const [level, setLevel] = useState<Level | undefined>(session?.level);
  const [note, setNote] = useState(session?.note ?? '');
  const subjectKind = useAppStore((s) => kindOfSubject(subjectId, s.subjects));
  // The rating of a practice exam: offered for literary subjects, and kept visible when the session already has one.
  const showRating = type === 'entrainement' && (offersPracticeRating(subjectKind) || session?.level !== undefined || session?.note !== undefined);
  const [error, setError] = useState<string>();

  const duration = Number(minutes);
  const valid = Number.isInteger(duration) && duration >= 1 && duration <= MAX_SESSION_MIN;

  function save(event: FormEvent) {
    event.preventDefault();
    if (!valid) return setError(`Une durée entière, de 1 à ${MAX_SESSION_MIN} minutes.`);
    if (!subjectId) return setError('Choisis une matière.');
    const base: StudySession = {
      id: session?.id ?? newId('session'),
      date,
      // Kept when correcting; never shown (only durations are displayed).
      start: session && session.date === date ? session.start : manualStart(date, today, duration),
      durationMin: duration,
      subjectId,
      type,
      // Time counted by itself stays so once corrected: today's next readings go on extending it (P2-M28).
      ...(session?.auto ? { auto: true } : {}),
    };
    const saved = withRating({ ...base, ...decodeTarget(target) }, { level, note });
    upsert(saved);
    const message = session ? 'Session corrigée' : `${formatDuration(duration)} ajoutée${duration > 1 ? 's' : ''}`;
    if (saved.level !== undefined) announceRating(saved, message);
    else showToast(message, undoAction);
    onClose();
  }

  function destroy() {
    if (!session) return;
    remove(session.id);
    showToast('Session supprimée', undoAction);
    onClose();
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="session-title" describedBy="session-hint">
      <form onSubmit={save} className="flex flex-col gap-4">
        <div>
          <h2 id="session-title" className="text-heading text-brand">
            {session ? 'Corriger la session' : 'Ajouter du temps'}
          </h2>
          <p id="session-hint" className="mt-1 text-sm text-muted">
            {session
              ? `${session.auto ? 'Temps compté tout seul. ' : ''}Change ce qui ne va pas, ou supprime-la.`
              : 'Tu as oublié le chronomètre ? Saisis le temps passé.'}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="session-date">
            <input id="session-date" type="date" className={inputClass} value={date} max={today} required onChange={(e) => setDate(e.target.value || today)} />
          </Field>
          <Field label="Durée (min)" htmlFor="session-minutes">
            <input
              id="session-minutes"
              type="number"
              inputMode="numeric"
              className={inputClass}
              value={minutes}
              onChange={(e) => {
                setMinutes(e.target.value);
                setError(undefined);
              }}
            />
          </Field>
        </div>
        <div className="-mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Durées rapides">
          {QUICK_DURATIONS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={duration === value}
              onClick={() => setMinutes(String(value))}
              className={`min-h-[36px] rounded-full border px-3 text-caption font-semibold ${
                duration === value ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-muted hover:text-text'
              }`}
            >
              {formatDuration(value)}
            </button>
          ))}
        </div>
        <Field label="Matière" htmlFor="session-subject">
          <select
            id="session-subject"
            className={inputClass}
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setTarget('');
            }}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <TargetSelect id="session-target" subjectId={subjectId} value={target} onChange={setTarget} />
        <fieldset>
          <legend className="text-sm font-semibold text-text">Type</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {(session?.type === 'cartes' ? [...MANUAL_STUDY_TYPES, 'cartes' as const] : MANUAL_STUDY_TYPES).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => setType(value)}
                className={`min-h-[44px] rounded-control border text-sm font-semibold ${
                  type === value ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
                }`}
              >
                {STUDY_TYPE_LABELS[value]}
              </button>
            ))}
          </div>
        </fieldset>
        {showRating && <PracticeRatingFields kind={subjectKind} level={level} note={note} onLevel={setLevel} onNote={setNote} idPrefix="session" />}
        {error && (
          <p className="text-caption font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          {session ? (
            <Button variant="danger" onClick={destroy} aria-label="Supprimer la session" className="min-h-[44px]">
              <Trash2 size={16} aria-hidden="true" /> <span className="hidden sm:inline">Supprimer</span>
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="min-h-[44px]">
              Annuler
            </Button>
            <Button type="submit" className="min-h-[44px]" disabled={!subjectId}>
              Enregistrer
            </Button>
          </div>
        </div>
      </form>
    </DialogFrame>,
    document.body,
  );
}

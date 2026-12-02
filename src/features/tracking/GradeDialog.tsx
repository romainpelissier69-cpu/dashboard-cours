import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { useDismiss } from '../../ui/useDismiss';
import { formatShortDate, todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import type { GradeEntry } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { DEADLINE_TYPE_LABELS } from '../deadlines/deadlines';
import { sortSubjects } from '../subjects/subjects';
import { formatDecimal, gradedCopyOf, pastDeadlines, readGradeInput, type GradeInput } from './tracking';

const QUICK_SCALES = ['20', '10', '40', '100'];
const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

type Props = { grade?: GradeEntry; onClose: () => void };

/** Adds or corrects a grade: on any scale, with its coefficient, optionally from a past deadline (P2-M10). */
export function GradeDialog({ grade, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  const subjects = sortSubjects(useAppStore((s) => s.subjects));
  const deadlines = useAppStore((s) => s.deadlines);
  const copies = useAppStore((s) => s.copies);
  const upsert = useAppStore((s) => s.upsertGrade);
  const remove = useAppStore((s) => s.deleteGrade);
  const today = todayLocal();
  const [subjectId, setSubjectId] = useState(grade?.subjectId ?? subjects[0]?.id ?? '');
  const [input, setInput] = useState<GradeInput>({
    value: grade ? formatDecimal(grade.grade.value) : '',
    outOf: grade ? formatDecimal(grade.grade.outOf) : '20',
    coef: formatDecimal(grade?.coef ?? 1),
  });
  const [date, setDate] = useState(grade?.date ?? today);
  const [title, setTitle] = useState(grade?.title ?? '');
  const [deadlineId, setDeadlineId] = useState(grade?.deadlineId ?? '');
  const [errors, setErrors] = useState<Partial<Record<keyof GradeInput | 'subject', string>>>({});
  const choices = pastDeadlines(deadlines, subjectId, today);
  const copy = gradedCopyOf(copies, deadlineId || undefined);

  function patch(field: keyof GradeInput, value: string) {
    setInput((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function chooseDeadline(id: string) {
    const previous = deadlines.find((d) => d.id === deadlineId);
    setDeadlineId(id);
    const deadline = deadlines.find((d) => d.id === id);
    if (!deadline) return;
    setDate(deadline.date);
    // The title follows the deadline unless it was typed by hand.
    if (!title.trim() || title === previous?.title) setTitle(deadline.title);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!subjectId) return setErrors({ subject: 'Choisis une matière.' });
    const read = readGradeInput(input);
    if (!read.ok) return setErrors(read.errors);
    // A grade lives in one place: the copy of this deadline already has it.
    if (copy) return;
    const saved: GradeEntry = {
      id: grade?.id ?? newId('note'),
      subjectId,
      date,
      grade: read.grade,
      coef: read.coef,
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(deadlineId ? { deadlineId } : {}),
    };
    upsert(saved);
    showToast(grade ? 'Note corrigée' : 'Note ajoutée', undoAction);
    onClose();
  }

  function destroy() {
    if (!grade) return;
    remove(grade.id);
    showToast('Note supprimée', undoAction);
    onClose();
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="grade-title" describedBy="grade-hint">
      <form onSubmit={save} className="-mx-1 flex max-h-[78vh] flex-col gap-4 overflow-y-auto px-1" noValidate>
        <div>
          <h2 id="grade-title" className="text-heading text-brand">
            {grade ? 'Corriger la note' : 'Ajouter une note'}
          </h2>
          <p id="grade-hint" className="mt-1 text-sm text-muted">
            Sur 20, 10, 40… avec son coefficient. Virgule acceptée (14,5).
          </p>
        </div>
        <Field label="Matière" htmlFor="grade-subject" error={errors.subject}>
          <select
            id="grade-subject"
            className={inputClass}
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setDeadlineId('');
            }}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Note" htmlFor="grade-value" error={errors.value}>
            <input id="grade-value" inputMode="decimal" autoComplete="off" className={inputClass} value={input.value} placeholder="14,5" onChange={(e) => patch('value', e.target.value)} />
          </Field>
          <Field label="Sur" htmlFor="grade-out-of" error={errors.outOf}>
            <input id="grade-out-of" inputMode="decimal" autoComplete="off" className={inputClass} value={input.outOf} onChange={(e) => patch('outOf', e.target.value)} />
          </Field>
          <Field label="Coef." htmlFor="grade-coef" error={errors.coef}>
            <input id="grade-coef" inputMode="decimal" autoComplete="off" className={inputClass} value={input.coef} onChange={(e) => patch('coef', e.target.value)} />
          </Field>
        </div>
        <div className="-mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Barèmes courants">
          {QUICK_SCALES.map((scale) => (
            <button
              key={scale}
              type="button"
              aria-pressed={input.outOf === scale}
              onClick={() => patch('outOf', scale)}
              className={`min-h-[36px] rounded-full border px-3 text-caption font-semibold ${
                input.outOf === scale ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-muted hover:text-text'
              }`}
            >
              sur {scale}
            </button>
          ))}
        </div>
        <Field label="Échéance (facultatif)" htmlFor="grade-deadline" hint={choices.length ? undefined : 'Aucune échéance passée dans cette matière.'}>
          <select id="grade-deadline" className={inputClass} value={deadlineId} onChange={(e) => chooseDeadline(e.target.value)} disabled={!choices.length && !deadlineId}>
            <option value="">Aucune</option>
            {choices.map((d) => (
              <option key={d.id} value={d.id}>
                {DEADLINE_TYPE_LABELS[d.type]} · {d.title} · {formatShortDate(d.date)}
              </option>
            ))}
          </select>
        </Field>
        {copy && (
          <p className="rounded-control border border-warning/25 bg-warning-soft px-3 py-2 text-caption font-medium text-warning" role="alert">
            Cette échéance a déjà une note dans la copie « {copy.title} » : elle est déjà comptée. Corrige-la dans la copie (Matières → Copies et
            sujets) plutôt que de la saisir deux fois.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="grade-date">
            <input id="grade-date" type="date" className={inputClass} value={date} max={today} required onChange={(e) => setDate(e.target.value || today)} />
          </Field>
          <Field label="Titre (facultatif)" htmlFor="grade-name">
            <input id="grade-name" className={inputClass} value={title} maxLength={200} placeholder="DS n°3" onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-2">
          {grade ? (
            <Button variant="danger" onClick={destroy} aria-label="Supprimer la note" className="min-h-[44px]">
              <Trash2 size={16} aria-hidden="true" /> <span className="hidden sm:inline">Supprimer</span>
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="min-h-[44px]">
              Annuler
            </Button>
            <Button type="submit" className="min-h-[44px]" disabled={!subjectId || copy !== undefined}>
              Enregistrer
            </Button>
          </div>
        </div>
      </form>
    </DialogFrame>,
    document.body,
  );
}

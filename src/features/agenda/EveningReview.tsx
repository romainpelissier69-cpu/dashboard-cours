import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { CalendarPlus, NotebookPen, Wand2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { formatLongDate } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { setJournalText, upsertEvents } from '../../store/operations';
import { useAppStore } from '../../store/useAppStore';
import { sortSubjects } from '../subjects/subjects';
import { draftToEvent, DUE_SOURCE_LABELS, parseHomeworkLines, type HomeworkDraft } from './homework';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

type Row = HomeworkDraft & { keep: boolean };

/**
 * « Bilan du soir »: what happened during the day (journal) and the homework given, analysed locally
 * and added to the agenda after an editable preview.
 */
export function EveningReview({ date }: { date: string }) {
  const saved = useAppStore((s) => s.journal.find((entry) => entry.date === date)?.text ?? '');
  const ctx = useAppStore(
    useShallow((s) => ({
      subjects: s.subjects,
      busySlots: s.busySlots,
      slotExceptions: s.slotExceptions,
      holidays: s.holidays,
      referenceEvenWeek: s.settings.referenceEvenWeek,
      parityByWeekNumber: s.settings.parityByWeekNumber,
    })),
  );
  const update = useAppStore((s) => s.update);
  const [journal, setJournal] = useState(saved);
  const [homework, setHomework] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const subjects = sortSubjects(ctx.subjects);
  const subjectName = (id?: string) => ctx.subjects.find((s) => s.id === id)?.name;

  function saveJournal() {
    update((d) => setJournalText(d, date, journal.trim()));
    showToast(journal.trim() ? 'Journée enregistrée' : 'Note de la journée effacée', undoAction);
  }

  function analyse() {
    setRows(parseHomeworkLines(homework, date, ctx.subjects, ctx).map((draft) => ({ ...draft, keep: true })));
  }

  const patchRow = (index: number, patch: Partial<Row>) =>
    setRows((current) => current?.map((row, i) => (i === index ? { ...row, ...patch } : row)) ?? null);

  const kept = (rows ?? []).filter((row) => row.keep && row.title.trim() && row.date);

  function addToAgenda() {
    const events = kept.map((row) => draftToEvent({ ...row, title: row.title.trim() }, newId(`devoir-${row.title}`)));
    update((d) => upsertEvents(d, events));
    showToast(`${events.length} devoir${events.length > 1 ? 's' : ''} ajouté${events.length > 1 ? 's' : ''} à l’agenda`, undoAction);
    setRows(null);
    setHomework('');
  }

  const prefix = `review-${date}`;

  return (
    <Card aria-labelledby={`${prefix}-title`} id="bilan-du-soir">
      <h2 id={`${prefix}-title`} className="flex items-center gap-2 text-heading text-brand">
        <NotebookPen size={18} className="text-primary" aria-hidden="true" /> Bilan du soir
      </h2>
      <p className="mt-0.5 text-sm text-muted">{formatLongDate(date)} : ce qui s’est passé, et les devoirs donnés.</p>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Field label="Ta journée" htmlFor={`${prefix}-journal`}>
            <textarea
              id={`${prefix}-journal`}
              className={`${inputClass} min-h-32`}
              value={journal}
              onChange={(e) => setJournal(e.target.value)}
              placeholder="Ce qui s’est passé, ce que tu as compris, ce qui coince…"
            />
          </Field>
          <div>
            <Button variant="secondary" onClick={saveJournal} disabled={journal === saved}>
              Enregistrer la journée
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Field
            label="Devoirs donnés (un par ligne)"
            htmlFor={`${prefix}-homework`}
            hint="Ex. « Maths : exercices 12 p. 84 pour jeudi ». Sans date, le devoir est pour le prochain cours de la matière."
          >
            <textarea
              id={`${prefix}-homework`}
              className={`${inputClass} min-h-32`}
              value={homework}
              onChange={(e) => {
                setHomework(e.target.value);
                setRows(null);
              }}
              placeholder={'Maths : exercices 12 p. 84 pour jeudi\nAnglais : apprendre le vocabulaire pour demain'}
            />
          </Field>
          <div>
            <Button variant="secondary" onClick={analyse} disabled={!homework.trim()}>
              <Wand2 size={15} aria-hidden="true" /> Analyser les devoirs
            </Button>
          </div>
        </div>
      </div>

      {rows && (
        <div className="mt-5 border-t border-border pt-4" aria-labelledby={`${prefix}-preview`} role="region">
          <h3 id={`${prefix}-preview`} className="font-bold text-brand">
            Aperçu : vérifie avant d’ajouter
          </h3>
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Aucune ligne de devoir.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-3">
              {rows.map((row, index) => (
                <li key={index} className="rounded-control border border-border p-3">
                  <p className="mb-2 text-xs text-muted">« {row.line} »</p>
                  <div className="grid gap-2 sm:grid-cols-[auto_1fr_10rem_10rem] sm:items-end">
                    <label className="flex items-center gap-1.5 text-sm">
                      <input type="checkbox" checked={row.keep} onChange={(e) => patchRow(index, { keep: e.target.checked })} />
                      <span className="sr-only">Garder le devoir {index + 1}</span>
                    </label>
                    <Field label="Devoir" htmlFor={`${prefix}-title-${index}`}>
                      <input
                        id={`${prefix}-title-${index}`}
                        className={inputClass}
                        value={row.title}
                        onChange={(e) => patchRow(index, { title: e.target.value })}
                      />
                    </Field>
                    <Field label="Matière" htmlFor={`${prefix}-subject-${index}`}>
                      <select
                        id={`${prefix}-subject-${index}`}
                        className={inputClass}
                        value={row.subjectId ?? ''}
                        onChange={(e) => patchRow(index, { subjectId: e.target.value || undefined })}
                      >
                        <option value="">Aucune</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Pour le" htmlFor={`${prefix}-date-${index}`} hint={DUE_SOURCE_LABELS[row.source]}>
                      <input
                        id={`${prefix}-date-${index}`}
                        type="date"
                        className={inputClass}
                        value={row.date}
                        onChange={(e) => patchRow(index, { date: e.target.value, source: 'texte' })}
                      />
                    </Field>
                  </div>
                  {row.subjectId && <p className="sr-only">Matière reconnue : {subjectName(row.subjectId)}</p>}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex gap-2">
            <Button onClick={addToAgenda} disabled={kept.length === 0}>
              <CalendarPlus size={15} aria-hidden="true" /> Ajouter au calendrier ({kept.length})
            </Button>
            <Button variant="secondary" onClick={() => setRows(null)}>
              Fermer l’aperçu
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

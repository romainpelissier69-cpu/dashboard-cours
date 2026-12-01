// Form of a copy (P2-M23): kind, title, date, grade, links, analysis, and the photos or PDF to send. The limits
// are shown before anything is chosen; each file is checked when chosen, before anything is sent.
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Camera, EyeOff, FolderOpen, X } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { formatShortDate, todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { COPY_KINDS, copySchema, MAX_FILES_PER_COPY, type Copy, type CopyKind, type Subject } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { COPY_KIND_LABELS, folderOf, formatBytes, parseDecimal, readGrade, REFERENCE_TEMPLATE } from './copies';
import { accessMessage, useFileAccess } from './fileAccess';
import { ACCEPT, checkPickedFile, LIMITS_TEXT, newFolder, prepareFile, sendFiles, tooManyFiles } from './fileUpload';

type Props = {
  subject: Subject;
  /** The copy being changed; absent for a new one. */
  copy?: Copy;
  initialKind?: CopyKind;
  onSaved: (copy: Copy, problems: string[]) => void;
  onCancel: () => void;
};

type Errors = Partial<Record<'title' | 'date' | 'grade' | 'coef' | 'files' | 'anonymized' | 'form', string>>;

const FIELD_OF_ISSUE: Record<string, keyof Errors> = { title: 'title', date: 'date', grade: 'grade', coef: 'coef', files: 'files', anonymized: 'anonymized' };

const pickButtonClass =
  'fx-press inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-surface-sunken focus-within:ring-4 focus-within:ring-primary/25';

export function CopyForm({ subject, copy, initialKind = 'copie', onSaved, onCancel }: Props) {
  const deadlines = useAppStore((s) => s.deadlines);
  const chapters = useAppStore((s) => s.chapters);
  const upsertCopy = useAppStore((s) => s.upsertCopy);
  const subjectDeadlines = useMemo(
    () => deadlines.filter((d) => d.subjectId === subject.id).sort((a, b) => b.date.localeCompare(a.date)),
    [deadlines, subject.id],
  );
  const subjectChapters = useMemo(() => sortChapters(chapters.filter((c) => c.subjectId === subject.id)), [chapters, subject.id]);

  const [kind, setKind] = useState<CopyKind>(copy?.kind ?? initialKind);
  const [title, setTitle] = useState(copy?.title ?? '');
  const [date, setDate] = useState(copy?.date ?? todayLocal());
  const [gradeValue, setGradeValue] = useState(copy?.grade ? String(copy.grade.value).replace('.', ',') : '');
  const [gradeOutOf, setGradeOutOf] = useState(copy?.grade ? String(copy.grade.outOf).replace('.', ',') : '20');
  const [coef, setCoef] = useState(copy?.coef ? String(copy.coef).replace('.', ',') : '');
  const [deadlineId, setDeadlineId] = useState(copy?.deadlineId ?? '');
  const [chapterIds, setChapterIds] = useState<string[]>(copy?.chapterIds ?? []);
  const [analysisMd, setAnalysisMd] = useState(copy?.analysisMd ?? (initialKind === 'reference' ? REFERENCE_TEMPLATE : ''));
  const [pending, setPending] = useState<File[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [anonymized, setAnonymized] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [progress, setProgress] = useState<string | null>(null);
  const access = useFileAccess();
  const blocked = accessMessage(access);
  const existing = copy?.files ?? [];
  const busy = progress !== null;
  const needsAnonymity = kind === 'reference' && (pending.length > 0 || (existing.length > 0 && !copy?.anonymized));

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    event.target.value = '';
    const problems: string[] = [];
    const accepted = chosen.filter((file) => {
      const check = checkPickedFile(file);
      if (!check.ok) problems.push(check.message);
      return check.ok;
    });
    const tooMany = tooManyFiles(existing.length + pending.length, accepted.length);
    if (tooMany) problems.push(tooMany);
    const room = Math.max(0, MAX_FILES_PER_COPY - existing.length - pending.length);
    setPending((previous) => [...previous, ...accepted.slice(0, room)]);
    setRejected(problems);
  }

  function chooseDeadline(id: string) {
    setDeadlineId(id);
    const deadline = subjectDeadlines.find((d) => d.id === id);
    // A copy of a DS: its title and date by default (still editable).
    if (deadline && !title.trim()) setTitle(deadline.title);
    if (deadline && !copy) setDate(deadline.date);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const next: Errors = {};
    const grade = readGrade(gradeValue, gradeOutOf);
    if (!grade.ok) next.grade = grade.message;
    const coefValue = parseDecimal(coef);
    if (coefValue !== null && (Number.isNaN(coefValue) || coefValue <= 0 || coefValue > 100)) next.coef = 'Coefficient : un nombre entre 0 et 100.';
    if (needsAnonymity && !anonymized) next.anonymized = 'Coche cette case une fois le nom masqué sur chaque fichier.';
    if (pending.length > 0 && access.status !== 'ready') next.files = blocked ?? 'Envoi impossible pour l’instant.';

    const candidate = {
      id: copy?.id ?? newId(title || COPY_KIND_LABELS[kind]),
      subjectId: subject.id,
      kind,
      title,
      date,
      ...(grade.ok && grade.grade ? { grade: grade.grade } : {}),
      ...(coefValue !== null && !Number.isNaN(coefValue) && kind !== 'reference' ? { coef: coefValue } : {}),
      ...(deadlineId ? { deadlineId } : {}),
      ...(chapterIds.length ? { chapterIds } : {}),
      analysisMd,
      ...(existing.length ? { files: existing } : {}),
      ...(kind === 'reference' && (anonymized || copy?.anonymized) ? { anonymized: true as const } : {}),
    };
    const parsed = copySchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = FIELD_OF_ISSUE[String(issue.path[0])] ?? 'form';
        next[field] ??= field === 'title' && issue.message === 'Champ obligatoire' ? 'Donne un titre à la copie (par exemple « DS n°3 »).' : issue.message;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || !parsed.success) return;

    let saved = parsed.data;
    const problems: string[] = [];
    if (pending.length > 0 && access.status === 'ready') {
      setProgress('Préparation des fichiers…');
      const prepared = [];
      for (const file of pending) {
        const result = await prepareFile(file);
        if (result.ok) prepared.push(result.file);
        else problems.push(result.message);
      }
      const report = await sendFiles(access.files, folderOf(copy) ?? newFolder(), prepared, (done, total) =>
        setProgress(`Envoi des fichiers : ${done} sur ${total}…`),
      );
      problems.push(...report.errors);
      if (report.sent.length) saved = { ...saved, files: [...existing, ...report.sent] };
    }
    upsertCopy(saved);
    setProgress(null);
    onSaved(saved, problems);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate aria-busy={busy}>
      <Field label="Type" htmlFor="copy-kind">
        <select id="copy-kind" className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as CopyKind)} disabled={busy}>
          {COPY_KINDS.map((k) => (
            <option key={k} value={k}>
              {COPY_KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </Field>
      {subjectDeadlines.length > 0 && kind !== 'reference' && (
        <Field label="Échéance (facultatif)" htmlFor="copy-deadline" hint="Le DS ou l’évaluation dont vient cette copie">
          <select id="copy-deadline" className={inputClass} value={deadlineId} onChange={(e) => chooseDeadline(e.target.value)} disabled={busy}>
            <option value="">Aucune</option>
            {subjectDeadlines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({formatShortDate(d.date)})
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Titre" htmlFor="copy-title" error={errors.title}>
        <input id="copy-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
      </Field>
      <Field label="Date" htmlFor="copy-date" error={errors.date}>
        <input id="copy-date" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} />
      </Field>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold text-text">Note (facultatif)</legend>
        <div className="flex items-center gap-2">
          <input
            id="copy-grade"
            aria-label="Note obtenue"
            inputMode="decimal"
            className={`${inputClass} w-24`}
            value={gradeValue}
            onChange={(e) => setGradeValue(e.target.value)}
            disabled={busy}
            placeholder="14,5"
          />
          <span className="text-sm text-muted">sur</span>
          <input
            id="copy-out-of"
            aria-label="Barème"
            inputMode="decimal"
            className={`${inputClass} w-20`}
            value={gradeOutOf}
            onChange={(e) => setGradeOutOf(e.target.value)}
            disabled={busy}
          />
          {kind === 'copie' && (
            <>
              <span className="text-sm text-muted">coef.</span>
              <input
                id="copy-coef"
                aria-label="Coefficient de la note"
                inputMode="decimal"
                className={`${inputClass} w-20`}
                value={coef}
                onChange={(e) => setCoef(e.target.value)}
                disabled={busy}
                placeholder="1"
              />
            </>
          )}
        </div>
        {(errors.grade || errors.coef) && (
          <p className="text-caption font-medium text-danger" role="alert">
            {errors.grade ?? errors.coef}
          </p>
        )}
      </fieldset>
      {subjectChapters.length > 0 && kind !== 'reference' && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-text">Chapitres (facultatif)</legend>
          <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {subjectChapters.map((chapter) => (
              <label key={chapter.id} className="flex min-h-10 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={chapterIds.includes(chapter.id)}
                  onChange={(e) => setChapterIds((ids) => (e.target.checked ? [...ids, chapter.id] : ids.filter((id) => id !== chapter.id)))}
                  disabled={busy}
                />
                {chapterLabel(chapter)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Field
        label={kind === 'reference' ? 'Ce qu’elle réussit, ce dont m’inspirer' : 'Analyse'}
        htmlFor="copy-analysis"
        hint="Markdown accepté. Tu peux aussi la demander à Claude (il ne voit pas les fichiers)."
      >
        <textarea id="copy-analysis" rows={6} className={`${inputClass} font-mono`} value={analysisMd} onChange={(e) => setAnalysisMd(e.target.value)} disabled={busy} />
      </Field>

      <fieldset className="flex flex-col gap-2 rounded-control border border-border bg-surface-sunken/50 p-3">
        <legend className="px-1 text-sm font-semibold text-text">Photos ou PDF</legend>
        <p className="text-caption text-muted">{LIMITS_TEXT}</p>
        {existing.length > 0 && (
          <p className="text-sm">
            Déjà envoyés : {existing.length} fichier{existing.length > 1 ? 's' : ''}.
          </p>
        )}
        {kind === 'reference' && (
          <p className="flex items-start gap-2 rounded-control bg-warning-soft p-2.5 text-sm text-warning">
            <EyeOff size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>
              Copie d’un autre élève : <strong>cache son nom avant la photo</strong> (pouce, recadrage dans Photos ou feutre). L’app ne peut pas
              lire l’image : c’est toi qui vérifies.
            </span>
          </p>
        )}
        {blocked && access.status !== 'checking' ? (
          <p className="text-sm text-muted" role="status">
            {blocked}{' '}
            {access.status === 'signed-out' && (
              <Link to="/parametres" className="font-medium text-primary hover:underline">
                Aller au compte en ligne
              </Link>
            )}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <label className={pickButtonClass}>
              <Camera size={16} aria-hidden="true" /> Prendre une photo
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} disabled={busy || access.status !== 'ready'} />
            </label>
            <label className={pickButtonClass}>
              <FolderOpen size={16} aria-hidden="true" /> Choisir des fichiers
              <input type="file" accept={ACCEPT} multiple className="sr-only" onChange={pick} disabled={busy || access.status !== 'ready'} />
            </label>
          </div>
        )}
        {rejected.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm text-danger" role="alert">
            {rejected.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        )}
        {pending.length > 0 && (
          <ul className="flex flex-col gap-1" aria-label="Fichiers à envoyer">
            {pending.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <span className="text-xs text-muted">{formatBytes(file.size)}</span>
                <Button
                  variant="ghost"
                  className="min-h-10 min-w-10"
                  onClick={() => setPending((files) => files.filter((_, i) => i !== index))}
                  aria-label={`Retirer ${file.name}`}
                  disabled={busy}
                >
                  <X size={14} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {errors.files && (
          <p className="text-caption font-medium text-danger" role="alert">
            {errors.files}
          </p>
        )}
        {needsAnonymity && (
          <label className="flex min-h-11 items-start gap-2 text-sm font-medium">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={anonymized} onChange={(e) => setAnonymized(e.target.checked)} disabled={busy} />
            J’ai masqué le nom de l’élève sur chaque fichier.
          </label>
        )}
        {errors.anonymized && (
          <p className="text-caption font-medium text-danger" role="alert">
            {errors.anonymized}
          </p>
        )}
      </fieldset>

      {errors.form && (
        <p className="text-sm font-medium text-danger" role="alert">
          {errors.form}
        </p>
      )}
      {progress && (
        <p className="text-sm text-muted" role="status">
          {progress}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {pending.length ? 'Enregistrer et envoyer' : 'Enregistrer'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

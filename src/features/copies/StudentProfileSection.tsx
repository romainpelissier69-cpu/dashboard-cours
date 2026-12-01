// « Mon profil » of a subject (P2-M23): the student's strengths and weaknesses and free notes, next to the
// teacher's profile. One profile per subject, id `profil-<subjectId>`.
import { useState, type FormEvent } from 'react';
import { Pencil, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Field } from '../../ui/Field';
import { Markdown } from '../../ui/Markdown';
import { inputClass } from '../../ui/styles';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { studentProfileId, studentProfileSchema, type Subject } from '../../lib/schemas';
import { parseLines } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';

export function StudentProfileSection({ subject }: { subject: Subject }) {
  const profile = useAppStore((s) => s.studentProfiles.find((p) => p.subjectId === subject.id));
  const upsertStudentProfile = useAppStore((s) => s.upsertStudentProfile);
  const deleteStudentProfile = useAppStore((s) => s.deleteStudentProfile);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [notesMd, setNotesMd] = useState('');
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setStrengths(profile?.strengths.join('\n') ?? '');
    setWeaknesses(profile?.weaknesses.join('\n') ?? '');
    setNotesMd(profile?.notesMd ?? '');
    setError(null);
    setEditing(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = studentProfileSchema.safeParse({
      id: profile?.id ?? studentProfileId(subject.id),
      subjectId: subject.id,
      strengths: parseLines(strengths),
      weaknesses: parseLines(weaknesses),
      notesMd,
      updatedAt: todayLocal(),
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Profil invalide.');
      return;
    }
    upsertStudentProfile(result.data);
    setEditing(false);
  }

  const header = (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 id="student-profile-title" className="truncate text-heading text-brand">
        Mon profil
      </h2>
      {profile && !editing && (
        <div className="flex gap-1">
          <Button variant="ghost" onClick={startEditing} aria-label="Modifier mon profil">
            <Pencil size={16} aria-hidden="true" />
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(true)} aria-label="Supprimer mon profil">
            <Trash2 size={16} aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );

  if (editing) {
    return (
      <>
        {header}
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <Field label="Mes points forts" htmlFor="student-strengths" hint="Un point par ligne" error={error ?? undefined}>
            <textarea id="student-strengths" rows={4} className={inputClass} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
          </Field>
          <Field label="Mes points faibles" htmlFor="student-weaknesses" hint="Un point par ligne">
            <textarea id="student-weaknesses" rows={4} className={inputClass} value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)} />
          </Field>
          <Field label="Notes" htmlFor="student-notes" hint="Markdown accepté (conseils, méthode, objectifs)">
            <textarea id="student-notes" rows={5} className={`${inputClass} font-mono`} value={notesMd} onChange={(e) => setNotesMd(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit">Enregistrer</Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Annuler
            </Button>
          </div>
        </form>
      </>
    );
  }

  if (!profile) {
    return (
      <>
        {header}
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
          <Sparkles size={28} className="text-primary" aria-hidden="true" />
          <p>Note ici tes points forts et tes points faibles dans cette matière, au fil de tes copies.</p>
          <Button variant="secondary" onClick={startEditing}>
            Remplir mon profil
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="flex flex-col gap-4 text-sm">
        <p className="text-xs text-muted">Mis à jour le {formatLongDate(profile.updatedAt)}</p>
        <Points title="Mes points forts" items={profile.strengths} />
        <Points title="Mes points faibles" items={profile.weaknesses} />
        {profile.notesMd.trim() && (
          <div>
            <p className="mb-1 font-medium">Notes</p>
            <Markdown source={profile.notesMd} />
          </div>
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title="Supprimer mon profil ?"
          message={`Tes points forts, tes points faibles et tes notes en ${subject.name} seront supprimés. Tes copies restent.`}
          onConfirm={() => {
            deleteStudentProfile(profile.id);
            setConfirming(false);
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="mb-1 font-medium">{title}</p>
      {items.length === 0 ? (
        <p className="text-muted">Rien de noté pour l’instant.</p>
      ) : (
        <ul className="list-disc pl-5">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

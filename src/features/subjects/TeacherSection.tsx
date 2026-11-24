import { useState, type FormEvent } from 'react';
import { Pencil, Trash2, UserRound } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { Markdown } from '../../ui/Markdown';
import { inputClass } from '../../ui/styles';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { teacherProfileSchema, type Subject } from '../../lib/schemas';
import { parseLines } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';

export function TeacherSection({ subject }: { subject: Subject }) {
  const teacher = useAppStore((s) => s.teachers.find((t) => t.subjectId === subject.id));
  const upsertTeacher = useAppStore((s) => s.upsertTeacher);
  const deleteTeacher = useAppStore((s) => s.deleteTeacher);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [expectations, setExpectations] = useState('');
  const [pitfalls, setPitfalls] = useState('');
  const [methodNotes, setMethodNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setName(teacher?.name ?? '');
    setExpectations(teacher?.expectations.join('\n') ?? '');
    setPitfalls(teacher?.pitfalls.join('\n') ?? '');
    setMethodNotes(teacher?.methodNotes ?? '');
    setError(null);
    setEditing(true);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = teacherProfileSchema.safeParse({
      id: teacher?.id ?? newId(`prof-${subject.name}`),
      name,
      subjectId: subject.id,
      expectations: parseLines(expectations),
      pitfalls: parseLines(pitfalls),
      methodNotes,
      updatedAt: todayLocal(),
    });
    if (!result.success) {
      setError(result.error.issues[0]?.path[0] === 'name' ? 'Indique le nom du prof.' : result.error.issues[0].message);
      return;
    }
    upsertTeacher(result.data);
    setEditing(false);
  }

  function handleDelete() {
    if (teacher && window.confirm(`Supprimer le profil de ${teacher.name} ?`)) deleteTeacher(teacher.id);
  }

  return (
    <Card aria-labelledby="teacher-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="teacher-title" className="text-heading text-brand">
          Profil du prof
        </h2>
        {teacher && !editing && (
          <div className="flex gap-1">
            <Button variant="ghost" onClick={startEditing} aria-label="Modifier le profil">
              <Pencil size={16} aria-hidden="true" />
            </Button>
            <Button variant="ghost" onClick={handleDelete} aria-label="Supprimer le profil">
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {editing ? (
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <Field label="Nom" htmlFor="teacher-name" error={error ?? undefined}>
            <input id="teacher-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Ce qu’il valorise" htmlFor="teacher-expectations" hint="Un point par ligne">
            <textarea
              id="teacher-expectations"
              rows={4}
              className={inputClass}
              value={expectations}
              onChange={(e) => setExpectations(e.target.value)}
            />
          </Field>
          <Field label="Ce qu’il sanctionne" htmlFor="teacher-pitfalls" hint="Un point par ligne">
            <textarea
              id="teacher-pitfalls"
              rows={4}
              className={inputClass}
              value={pitfalls}
              onChange={(e) => setPitfalls(e.target.value)}
            />
          </Field>
          <Field label="Notes de méthode" htmlFor="teacher-notes" hint="Markdown accepté">
            <textarea
              id="teacher-notes"
              rows={5}
              className={`${inputClass} font-mono`}
              value={methodNotes}
              onChange={(e) => setMethodNotes(e.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit">Enregistrer</Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Annuler
            </Button>
          </div>
        </form>
      ) : teacher ? (
        <div className="flex flex-col gap-4 text-sm">
          <div>
            <p className="font-semibold">{teacher.name}</p>
            <p className="text-xs text-muted">Mis à jour le {formatLongDate(teacher.updatedAt)}</p>
          </div>
          <TeacherList title="Ce qu’il valorise" items={teacher.expectations} />
          <TeacherList title="Ce qu’il sanctionne" items={teacher.pitfalls} />
          {teacher.methodNotes.trim() && (
            <div>
              <p className="mb-1 font-medium">Notes de méthode</p>
              <Markdown source={teacher.methodNotes} />
            </div>
          )}
          <p className="text-xs text-muted">Ce profil est une aide : il se complète au fil des copies.</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
          <UserRound size={28} className="text-primary" aria-hidden="true" />
          <p>Aucun profil pour ce prof.</p>
          <Button variant="secondary" onClick={startEditing}>
            Créer le profil
          </Button>
        </div>
      )}
    </Card>
  );
}

function TeacherList({ title, items }: { title: string; items: string[] }) {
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

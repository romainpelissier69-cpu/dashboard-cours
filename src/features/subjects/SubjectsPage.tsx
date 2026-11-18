import { useState } from 'react';
import { Link } from 'react-router';
import { BookOpen, ChevronRight, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { useAppStore } from '../../store/useAppStore';
import { countByStatus } from '../fiches/fiches';
import { SubjectForm } from './SubjectForm';
import { pickSubjectColor, sortSubjects } from './subjects';

export function SubjectsPage() {
  const subjects = useAppStore((s) => s.subjects);
  const fiches = useAppStore((s) => s.fiches);
  const upsertSubject = useAppStore((s) => s.upsertSubject);
  const [creating, setCreating] = useState(false);

  const addButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus size={16} aria-hidden="true" /> Nouvelle matière
    </Button>
  );

  return (
    <>
      <PageHeader title="Matières" subtitle="Tes matières, leurs fiches et le profil de chaque prof." actions={!creating && addButton} />

      {creating && (
        <Card className="mb-6" aria-label="Nouvelle matière">
          <SubjectForm
            defaultColor={pickSubjectColor(subjects)}
            onSubmit={(subject) => {
              upsertSubject(subject);
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        </Card>
      )}

      {subjects.length === 0 && !creating ? (
        <EmptyState
          icon={BookOpen}
          title="Aucune matière pour l'instant"
          text="Commence par ajouter tes matières avec leur coefficient. Tu pourras ensuite y ranger tes fiches."
          action={addButton}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sortSubjects(subjects).map((subject, index) => {
            const subjectFiches = fiches.filter((f) => f.subjectId === subject.id);
            const counts = countByStatus(subjectFiches);
            return (
              <motion.li
                key={subject.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
              >
                <Link
                  to={`/matieres/${subject.id}`}
                  className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card transition hover:border-primary"
                >
                  <span className="h-10 w-2 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{subject.name}</p>
                    <p className="text-xs text-muted">
                      Coef. {subject.coef} · {subjectFiches.length} fiche{subjectFiches.length > 1 ? 's' : ''}
                      {counts.a_revoir > 0 && ` · ${counts.a_revoir} à revoir`}
                    </p>
                  </div>
                  <ChevronRight size={18} className="text-muted" aria-hidden="true" />
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
    </>
  );
}

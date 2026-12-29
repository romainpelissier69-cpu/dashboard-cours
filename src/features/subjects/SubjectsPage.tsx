import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { FichesArt } from '../../ui/illustrations';
import { indexedItemVariants } from '../../ui/motion';
import { PageHeader } from '../../ui/PageHeader';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { paletteScheme } from '../../ui/tokens';
import { subjectArtKey, subjectIcon } from '../../lib/subjectIcon';
import { hasPhotoArt, subjectArt } from '../../ui/subjectArt';
import { useAppStore } from '../../store/useAppStore';
import { useFiches } from '../cards/useFiches';
import { countByStatus } from '../fiches/fiches';
import { ChaptersToRate } from '../mastery/ChaptersToRate';
import { SearchField } from '../search/SearchTriggers';
import { StatusBar, StatusRing } from '../fiches/StatusChart';
import { SubjectForm } from './SubjectForm';
import { pickSubjectColor, sortSubjects } from './subjects';

export function SubjectsPage() {
  const subjects = useAppStore((s) => s.subjects);
  const fiches = useFiches();
  const upsertSubject = useAppStore((s) => s.upsertSubject);
  const [creating, setCreating] = useState(false);
  const theme = useTheme();

  const addButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus size={16} aria-hidden="true" /> Nouvelle matière
    </Button>
  );
  const sorted = sortSubjects(subjects);

  return (
    <>
      <PageHeader title="Matières" subtitle="Tes matières, leurs fiches et le profil de chaque prof." actions={!creating && addButton} />

      {subjects.length > 0 && <SearchField label="Chercher dans mes cours" filter="cours" className="mb-6" />}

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

      <ChaptersToRate />

      {subjects.length > 0 && fiches.length > 0 && (
        <div className="mb-6 grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Card aria-labelledby="fiches-status-title">
            <h2 id="fiches-status-title" className="text-heading text-brand">
              Où en sont tes fiches
            </h2>
            <p className="mb-4 mt-0.5 text-caption text-muted">Répartition par statut, toutes matières.</p>
            <StatusRing fiches={fiches} />
          </Card>
          <Card aria-labelledby="fiches-subject-title">
            <h2 id="fiches-subject-title" className="text-heading text-brand">
              Fiches par matière
            </h2>
            <p className="mb-4 mt-0.5 text-caption text-muted">Survole ou parcours au clavier pour le détail.</p>
            <AnimatedBars
              orientation="horizontal"
              label="Nombre de fiches par matière"
              data={sorted.map((subject) => {
                const count = fiches.filter((f) => f.subjectId === subject.id).length;
                const toReview = countByStatus(fiches.filter((f) => f.subjectId === subject.id)).a_revoir;
                return {
                  label: subject.name,
                  value: count,
                  valueLabel: `${count}`,
                  title: `${count} fiche${count > 1 ? 's' : ''}, ${toReview} à revoir`,
                  color: subjectDisplay(subject.color, theme).color,
                };
              })}
            />
          </Card>
        </div>
      )}

      {subjects.length === 0 && !creating ? (
        <EmptyState
          icon={Plus}
          art={<FichesArt className="h-28 w-auto" />}
          title="Aucune matière pour l’instant"
          text="Commence par ajouter tes matières avec leur coefficient. Tu pourras ensuite y ranger tes fiches."
          action={addButton}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sorted.map((subject, index) => {
            const subjectFiches = fiches.filter((f) => f.subjectId === subject.id);
            const counts = countByStatus(subjectFiches);
            const display = subjectDisplay(subject.color, theme);
            return (
              <motion.li key={subject.id} variants={indexedItemVariants} custom={index} initial="hidden" animate="show">
                <Link
                  to={`/matieres/${subject.id}`}
                  className="surface-card fx-spotlight fx-lift group flex flex-col gap-3 rounded-card border border-border p-4 hover:border-primary/40"
                >
                  <span className="flex items-center gap-3">
                    {hasPhotoArt(theme) && subjectArtKey(subject.name) ? (
                      <img src={subjectArt[subjectArtKey(subject.name)!]} alt="" width={44} height={44} className="h-11 w-11 shrink-0 drop-shadow-[0_6px_14px_rgba(40,90,255,0.35)]" />
                    ) : (
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.8rem] text-sm font-extrabold"
                        style={{ backgroundColor: display.soft, color: paletteScheme(theme) === 'dark' ? display.color : 'rgb(var(--c-brand))' }}
                        aria-hidden="true"
                      >
                        <SubjectGlyph name={subject.name} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-brand">{subject.name}</span>
                      <span className="block text-caption text-muted">
                        Coef. {subject.coef} · {subjectFiches.length} fiche{subjectFiches.length > 1 ? 's' : ''}
                        {counts.a_revoir > 0 && ` · ${counts.a_revoir} à revoir`}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-muted transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                  <StatusBar fiches={subjectFiches} delay={0.25 + Math.min(index, 8) * 0.06} />
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/** Icon of the subject (by keywords), or its first two letters. */
function SubjectGlyph({ name }: { name: string }) {
  const Icon = subjectIcon(name);
  return Icon ? <Icon size={19} strokeWidth={2.25} aria-hidden="true" /> : <>{name.slice(0, 2)}</>;
}

import { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CalendarClock, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { DeadlinesArt } from '../../ui/illustrations';
import { indexedItemVariants } from '../../ui/motion';
import { PageHeader } from '../../ui/PageHeader';
import { todayLocal } from '../../lib/dates';
import type { Deadline } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { DeadlineCard } from './DeadlineCard';
import { DeadlineForm } from './DeadlineForm';
import { splitDeadlines } from './deadlines';

export function DeadlinesPage() {
  const deadlines = useAppStore((s) => s.deadlines);
  const subjects = useAppStore((s) => s.subjects);
  const fiches = useAppStore((s) => s.fiches);
  const upsertDeadline = useAppStore((s) => s.upsertDeadline);
  const deleteDeadline = useAppStore((s) => s.deleteDeadline);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);

  const today = todayLocal();
  const { upcoming, past } = splitDeadlines(deadlines, today);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  if (subjects.length === 0) {
    return (
      <>
        <PageHeader title="Échéances" />
        <EmptyState
          icon={BookOpen}
          title="Ajoute d’abord une matière"
          text="Chaque échéance (DS, composition, oral…) est rattachée à une matière."
          action={
            <Link
              to="/matieres"
              className="fx-press fx-glow inline-flex items-center gap-1.5 rounded-control bg-gradient-brand px-3.5 py-2 text-sm font-semibold text-primary-foreground"
            >
              Aller aux matières
            </Link>
          }
        />
      </>
    );
  }

  function handleDelete(deadline: Deadline) {
    if (window.confirm(`Supprimer « ${deadline.title} » ? Les révisions prévues pour cette échéance seront aussi supprimées.`)) {
      deleteDeadline(deadline.id);
    }
  }

  const renderCard = (deadline: Deadline, index: number) =>
    editingId === deadline.id ? (
      <li key={deadline.id}>
        <Card aria-label={`Modifier ${deadline.title}`}>
          <DeadlineForm
            initial={deadline}
            subjects={subjects}
            fiches={fiches}
            onSubmit={(next) => {
              upsertDeadline(next);
              setEditingId(null);
            }}
            onCancel={() => setEditingId(null)}
          />
        </Card>
      </li>
    ) : (
      <motion.li key={deadline.id} variants={indexedItemVariants} custom={index} initial="hidden" animate="show" exit={{ opacity: 0 }}>
        <DeadlineCard
          deadline={deadline}
          subject={subjectById.get(deadline.subjectId)}
          fiches={fiches}
          today={today}
          onEdit={() => setEditingId(deadline.id)}
          onDelete={() => handleDelete(deadline)}
        />
      </motion.li>
    );

  const addButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus size={16} aria-hidden="true" /> Nouvelle échéance
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Échéances"
        subtitle="DS, compositions, bacs blancs et oraux, du plus proche au plus lointain."
        actions={!creating && addButton}
      />

      {creating && (
        <Card className="mb-6" aria-label="Nouvelle échéance">
          <DeadlineForm
            subjects={subjects}
            fiches={fiches}
            onSubmit={(deadline) => {
              upsertDeadline(deadline);
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        </Card>
      )}

      {upcoming.length === 0 && !creating ? (
        <EmptyState
          icon={CalendarClock}
          art={<DeadlinesArt className="h-28 w-auto" />}
          title="Aucune échéance à venir"
          text="Ajoute tes prochains DS et compositions pour voir le compte à rebours et préparer le planning de révision."
          action={addButton}
        />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Échéances à venir">
          <AnimatePresence>{upcoming.map(renderCard)}</AnimatePresence>
        </ul>
      )}

      {past.length > 0 && (
        <section className="mt-8">
          <button
            type="button"
            className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-text"
            aria-expanded={showPast}
            onClick={() => setShowPast((v) => !v)}
          >
            {showPast ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
            Échéances passées ({past.length})
          </button>
          {showPast && (
            <ul className="flex flex-col gap-3" aria-label="Échéances passées">
              {past.map(renderCard)}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

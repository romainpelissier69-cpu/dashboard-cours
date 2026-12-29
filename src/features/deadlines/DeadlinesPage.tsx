import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CalendarClock, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { DeadlinesArt } from '../../ui/illustrations';
import { indexedItemVariants } from '../../ui/motion';
import { PageHeader } from '../../ui/PageHeader';
import { useRestoreReturn } from '../../ui/readerReturn';
import { todayLocal } from '../../lib/dates';
import type { Deadline, Level } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { setChapterLevels, upsertDeadline as upsertDeadlineOp } from '../../store/operations';
import { useFiches } from '../cards/useFiches';
import { DeadlineCard } from './DeadlineCard';
import { DeadlineForm } from './DeadlineForm';
import { deadlineCardId, splitDeadlines } from './deadlines';

export function DeadlinesPage() {
  const deadlines = useAppStore((s) => s.deadlines);
  const subjects = useAppStore((s) => s.subjects);
  const fiches = useFiches();
  const chapters = useAppStore((s) => s.chapters);
  const cards = useAppStore((s) => s.cards);
  useRestoreReturn();
  const update = useAppStore((s) => s.update);
  const deleteDeadline = useAppStore((s) => s.deleteDeadline);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  /** The form opens on the program (« Corriger »), here or from the Planning (`?programme=<id>`). */
  const [focusProgram, setFocusProgram] = useState(false);
  const [params, setParams] = useSearchParams();
  const requested = params.get('programme');

  const today = todayLocal();

  function edit(id: string, onProgram: boolean) {
    setFocusProgram(onProgram);
    setEditingId(id);
  }

  useEffect(() => {
    if (!requested) return;
    const deadline = useAppStore.getState().deadlines.find((d) => d.id === requested);
    if (deadline) {
      setFocusProgram(true);
      setEditingId(deadline.id);
      if (deadline.date < todayLocal()) setShowPast(true);
    }
    // Used once: a reload or a « Retour » does not open the form again.
    setParams({}, { replace: true });
  }, [requested, setParams]);

  // `?voir=<id>` (a result of the search): the list scrolls to that deadline.
  const lookedFor = params.get('voir');
  useEffect(() => {
    if (!lookedFor) return;
    const deadline = useAppStore.getState().deadlines.find((d) => d.id === lookedFor);
    if (deadline && deadline.date < todayLocal() && !showPast) {
      setShowPast(true);
      return;
    }
    const card = document.getElementById(deadlineCardId(lookedFor));
    card?.scrollIntoView?.({ block: 'center' });
    card?.focus({ preventScroll: true });
    setParams({}, { replace: true });
  }, [lookedFor, showPast, setParams]);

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

  /** Saves the deadline and the levels set while choosing its program, undone in one step. */
  function save(deadline: Deadline, levels: Record<string, Level>) {
    update((d) => setChapterLevels(upsertDeadlineOp(d, deadline), levels));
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
            focusProgram={focusProgram}
            subjects={subjects}
            fiches={fiches}
            chapters={chapters}
            deadlines={deadlines}
            onSubmit={(next, levels) => {
              save(next, levels);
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
          data={{ deadlines, fiches, chapters, subjects }}
          cards={cards}
          today={today}
          onEdit={() => edit(deadline.id, false)}
          onEditProgram={() => edit(deadline.id, true)}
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
            chapters={chapters}
            deadlines={deadlines}
            onSubmit={(deadline, statuses) => {
              save(deadline, statuses);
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
          text="Ajoute tes prochains DS et compositions pour voir le compte à rebours et préparer tes révisions."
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

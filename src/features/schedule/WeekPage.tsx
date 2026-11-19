import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../ui/Button';
import { PageHeader } from '../../ui/PageHeader';
import { addDays, formatWeekRange, startOfWeek, todayLocal, weekDates, weekParity } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { BusySlotsSection } from './BusySlotsSection';
import { ManualBlocksSection } from './ManualBlocksSection';
import { useUndoShortcut } from './useUndoShortcut';
import { WeekGrid } from './WeekGrid';

export function WeekPage() {
  const today = todayLocal();
  const currentWeek = startOfWeek(today);
  const [weekStart, setWeekStart] = useState(currentWeek);
  useUndoShortcut();
  const reference = useAppStore((s) => s.settings.referenceEvenWeek);
  const usesParity = useAppStore((s) => s.busySlots.some((slot) => slot.weeks !== undefined));

  return (
    <>
      <PageHeader
        title="Semaine"
        subtitle={`Semaine ${formatWeekRange(weekStart)}${usesParity ? ` · semaine ${weekParity(weekStart, reference)}` : ''}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Semaine précédente">
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <Button variant="secondary" onClick={() => setWeekStart(currentWeek)} disabled={weekStart === currentWeek}>
              Cette semaine
            </Button>
            <Button variant="secondary" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Semaine suivante">
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </>
        }
      />
      <p className="mb-2 text-xs text-muted">
        Clique sur un élément pour le modifier, clic droit (ou appui long) pour ses actions, clic sur une case vide pour ajouter.
        Fais glisser pour déplacer, tire le bord bas pour changer la durée. Ctrl+Z annule.
      </p>
      <WeekGrid dates={weekDates(weekStart)} today={today} />
      <details className="group mt-6">
        <summary className="cursor-pointer select-none text-sm font-medium text-muted hover:text-text">
          Voir tous les créneaux fixes et indisponibilités en liste
        </summary>
        <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
          <BusySlotsSection />
          <ManualBlocksSection />
        </div>
      </details>
    </>
  );
}

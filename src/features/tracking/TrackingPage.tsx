import { type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '../../ui/PageHeader';
import { CrossingsPanel } from './CrossingsPanel';
import { GradesPanel } from './GradesPanel';
import { ScreenPanel } from './ScreenPanel';
import { SleepPanel } from './SleepPanel';

type Tab = 'notes' | 'sommeil' | 'ecran' | 'croisements';
const TABS: { id: Tab; label: string }[] = [
  { id: 'notes', label: 'Notes' },
  { id: 'sommeil', label: 'Sommeil' },
  { id: 'ecran', label: 'Écran' },
  { id: 'croisements', label: 'Croisements' },
];

function isTab(value: string | null): value is Tab {
  return TABS.some((tab) => tab.id === value);
}

/**
 * « Cycle et suivi » (P2-M10): grades and averages, sleep, screen time, and what they look like side by side.
 * Private module: routed only when the account turned it on (Paramètres). The tab is kept in the address.
 */
export function TrackingPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('onglet');
  const tab: Tab = isTab(raw) ? raw : 'notes';

  function choose(next: Tab) {
    setParams(next === 'notes' ? {} : { onglet: next }, { replace: true });
  }

  // Arrows move between the tabs (pattern of the tabs of WAI-ARIA).
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const index = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(index + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]!.id;
    choose(next);
    document.getElementById(`tracking-tab-${next}`)?.focus();
  }

  return (
    <>
      <PageHeader title="Cycle et suivi" subtitle="Tes notes et moyennes, ton sommeil et ton temps d’écran. Visible seulement sur ton compte." />
      <div
        role="tablist"
        aria-label="Cycle et suivi"
        className="mb-5 grid grid-cols-4 rounded-control border border-border bg-surface-sunken p-1"
        onKeyDown={onKeyDown}
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            id={`tracking-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="tracking-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => choose(id)}
            className={`fx-press min-h-11 truncate rounded-[0.55rem] px-1 text-[0.8rem] font-semibold sm:px-3 sm:text-sm ${
              tab === id ? 'border border-border bg-surface-raised text-text shadow-card' : 'text-muted hover:text-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="tracking-panel" role="tabpanel" aria-labelledby={`tracking-tab-${tab}`} className="flex flex-col gap-5">
        {tab === 'notes' && <GradesPanel />}
        {tab === 'sommeil' && <SleepPanel />}
        {tab === 'ecran' && <ScreenPanel />}
        {tab === 'croisements' && <CrossingsPanel />}
      </div>
    </>
  );
}

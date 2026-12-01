// Teacher's profile and « Mon profil » side by side in one card with two tabs (P2-M23). The reference copies
// live in the teacher's tab.
import { useState, type KeyboardEvent } from 'react';
import { Card } from '../../ui/Card';
import type { Subject } from '../../lib/schemas';
import { TeacherSection } from '../subjects/TeacherSection';
import { ReferenceCopies } from './CopyList';
import { StudentProfileSection } from './StudentProfileSection';

type Tab = 'prof' | 'moi';
const TABS: { id: Tab; label: string }[] = [
  { id: 'prof', label: 'Prof' },
  { id: 'moi', label: 'Mon profil' },
];
/** The tab chosen last, for this tab of the browser (coming back from a copy keeps it). */
const TAB_KEY = 'dashboard-cours:profile-tab';

function readTab(): Tab {
  try {
    return sessionStorage.getItem(TAB_KEY) === 'moi' ? 'moi' : 'prof';
  } catch {
    return 'prof';
  }
}

export function ProfilesCard({ subject }: { subject: Subject }) {
  const [tab, setTab] = useState<Tab>(readTab);

  function choose(next: Tab) {
    setTab(next);
    try {
      sessionStorage.setItem(TAB_KEY, next);
    } catch {
      // Not remembered: no harm.
    }
  }

  // Arrows move between the tabs (pattern of the tabs of WAI-ARIA).
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = tab === 'prof' ? 'moi' : 'prof';
    choose(next);
    document.getElementById(`profiles-tab-${next}`)?.focus();
  }

  return (
    <Card aria-label="Profils">
      <div role="tablist" aria-label="Profils" className="mb-4 grid grid-cols-2 rounded-control border border-border bg-surface-sunken p-1" onKeyDown={onKeyDown}>
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            id={`profiles-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`profiles-panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => choose(id)}
            className={`fx-press min-h-11 rounded-[0.55rem] px-3 text-sm font-semibold ${
              tab === id ? 'border border-border bg-surface-raised text-text shadow-card' : 'text-muted hover:text-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div id={`profiles-panel-${tab}`} role="tabpanel" aria-labelledby={`profiles-tab-${tab}`}>
        {tab === 'prof' ? (
          <>
            <TeacherSection subject={subject} embedded />
            <ReferenceCopies subject={subject} />
          </>
        ) : (
          <StudentProfileSection subject={subject} />
        )}
      </div>
    </Card>
  );
}

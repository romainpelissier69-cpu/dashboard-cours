import { lazy, Suspense } from 'react';
import { Card } from '../../ui/Card';
import { AccountSection } from '../account/AccountSection';
import { PageHeader } from '../../ui/PageHeader';
import { ThemeSwitch } from '../../ui/ThemeToggle';
import { SchoolCalendarSection } from '../schedule/SchoolCalendarSection';
import { CycleTrackingSection } from '../tracking/CycleTrackingSection';
import { BackupSection } from './BackupSection';
import { PhoneSection } from './PhoneSection';
import { PlannerSettingsForm } from './PlannerSettingsForm';
import { StorageSection } from './StorageSection';
import { VersionSection } from './VersionSection';

// « Claude connecté » (P2-M24): loaded on demand, it needs the online service anyway.
const ClaudeConnectionSection = lazy(() => import('../connector/ClaudeConnectionSection').then((module) => ({ default: module.ClaudeConnectionSection })));

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" subtitle="Compte en ligne, sauvegarde et stockage de tes données, calendrier scolaire et réglages du planning de révision." />
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="appearance-title">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 id="appearance-title" className="text-heading text-brand">
                Apparence
              </h2>
              <p className="mt-1 text-sm text-muted">Thème clair ou sombre. Ce choix reste dans ce navigateur et ne fait pas partie des sauvegardes.</p>
            </div>
            <ThemeSwitch />
          </div>
        </Card>
        <AccountSection />
        <Suspense fallback={null}>
          <ClaudeConnectionSection />
        </Suspense>
        <PhoneSection />
        <BackupSection />
        <StorageSection />
        <SchoolCalendarSection />
        <PlannerSettingsForm />
        {/* Low on the page on purpose: the private module stays discreet (P2-M10). */}
        <CycleTrackingSection />
        <VersionSection />
      </div>
    </>
  );
}

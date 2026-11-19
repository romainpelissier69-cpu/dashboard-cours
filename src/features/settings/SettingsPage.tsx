import { PageHeader } from '../../ui/PageHeader';
import { SchoolCalendarSection } from '../schedule/SchoolCalendarSection';
import { BackupSection } from './BackupSection';
import { PlannerSettingsForm } from './PlannerSettingsForm';

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" subtitle="Sauvegarde de tes données, calendrier scolaire et réglages du planning de révision." />
      <div className="flex flex-col gap-6">
        <BackupSection />
        <SchoolCalendarSection />
        <PlannerSettingsForm />
      </div>
    </>
  );
}

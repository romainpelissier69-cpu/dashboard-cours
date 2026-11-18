import { PageHeader } from '../../ui/PageHeader';
import { BackupSection } from './BackupSection';
import { PlannerSettingsForm } from './PlannerSettingsForm';

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Paramètres" subtitle="Sauvegarde de tes données et réglages du planning de révision." />
      <div className="flex flex-col gap-6">
        <BackupSection />
        <PlannerSettingsForm />
      </div>
    </>
  );
}

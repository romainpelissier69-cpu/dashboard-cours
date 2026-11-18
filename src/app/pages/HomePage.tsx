import { Sun } from 'lucide-react';
import { PageHeader } from '../../ui/PageHeader';
import { EmptyState } from '../../ui/EmptyState';
import { formatLongDate, todayLocal } from '../../lib/dates';

export function HomePage() {
  return (
    <>
      <PageHeader title="Aujourd'hui" subtitle={formatLongDate(todayLocal())} />
      <EmptyState
        icon={Sun}
        title="Ton tableau de bord du jour arrive bientôt"
        text="Les échéances à venir et les révisions du jour s'afficheront ici."
      />
    </>
  );
}

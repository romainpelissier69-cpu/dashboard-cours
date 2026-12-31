import type { ReactElement } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from './Card';
import { HabitsArt, HouseArt, SelfCareArt, SportArt, type LifeArtProps } from './lifeArt';
import { PageHeader } from './PageHeader';
import { GoalsArt, HealthArt, JournalArt, MoneyArt } from './soonArt';

export type SoonTab = 'habitudes' | 'sport' | 'sante' | 'argent' | 'soin-de-soi' | 'objectifs' | 'journal' | 'maison';

/** What each tab to come will be for. A mission that builds one removes its line here. */
const TABS: Record<SoonTab, { title: string; text: string; Art: (props: LifeArtProps) => ReactElement }> = {
  habitudes: { title: 'Habitudes', text: 'Tes habitudes de chaque jour, à cocher en un appui. Ça arrive juste après.', Art: HabitsArt },
  sport: { title: 'Sport', text: 'Tes entraînements et la charge de tes semaines. Bientôt ici.', Art: SportArt },
  sante: { title: 'Santé', text: 'Ton poids, tes pas, ton sommeil et tes médicaments, avec leurs courbes. Bientôt ici.', Art: HealthArt },
  argent: { title: 'Argent', text: 'Ce que tu dépenses, ce que tu reçois, et ta limite du mois. Bientôt ici.', Art: MoneyArt },
  'soin-de-soi': { title: 'Soin de soi', text: 'Une place pour prendre soin de toi. Elle se remplira plus tard.', Art: SelfCareArt },
  objectifs: { title: 'Objectifs', text: 'Ce que tu veux atteindre, et la prochaine étape. Plus tard.', Art: GoalsArt },
  journal: { title: 'Journal', text: 'Une place pour écrire. Plus tard ; le bilan du soir reste dans l’Agenda.', Art: JournalArt },
  maison: { title: 'Maison', text: 'Ce qu’il y a à faire à la maison. Plus tard.', Art: HouseArt },
};

/** A tab whose content is still to come: what it will be for, and the way back. */
export function SoonPage({ tab }: { tab: SoonTab }) {
  const { title, text, Art } = TABS[tab];
  return (
    <>
      <PageHeader title={title} />
      <Card className="flex min-h-[22rem] flex-col items-center justify-center gap-4 text-center" aria-label={`${title}, bientôt`}>
        <Art className="h-36 w-auto" />
        <p className="max-w-md text-balance text-text">{text}</p>
        <div className="back-slot">
          <Link to="/">
            <ArrowLeft size={16} aria-hidden="true" /> Revenir à Aujourd’hui
          </Link>
        </div>
      </Card>
    </>
  );
}

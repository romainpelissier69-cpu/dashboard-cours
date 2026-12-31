// The status computed from the cards (P2-M28) replaces the stored one in every screen and every text for Claude, and
// is never written back.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import type { Flashcard } from '../../lib/schemas';
import { addDays, todayLocal } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { makeCard, makeChapter, makeData, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { eveningReview, listItems } from '../connector/connectorData';
import { buildChatContext } from '../importer/chatContext';
import { buildActivityReport, buildCoachRequest } from '../importer/coach';

const today = todayLocal();
const cardsAt = (step: number, count = 4): Flashcard[] =>
  Array.from({ length: count }, (_, i) =>
    makeCard({ id: `c${i}`, subjectId: 'maths', ficheId: 'f1', review: { step, dueOn: addDays(today, 3), lastOn: addDays(today, -1), count: 2, lapses: 0 } }),
  );

/** Stored « à revoir », but its cards are known: « maîtrisée ». The chapter reaches the automatic level 1. */
const data = makeData({
  subjects: [makeSubject({ id: 'maths', name: 'Maths', kind: 'scientifique' })],
  chapters: [makeChapter({ id: 'ch1', subjectId: 'maths', number: 1, title: 'Limites', startDate: addDays(today, -20) })],
  fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Formes indéterminées', chapterId: 'ch1', status: 'a_revoir', courseDate: addDays(today, -20) })],
  deadlines: [makeDeadline({ id: 'ds', subjectId: 'maths', title: 'DS de maths', date: addDays(today, 5), ficheIds: ['f1'] })],
  cards: cardsAt(4),
});

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('status computed from the cards', () => {
  beforeEach(() => resetStore(data));

  it('replaces the picker on the page of the fiche, and the stored status does not move', () => {
    open('/fiches/f1');
    expect(screen.getByText('Maîtrisée')).toBeInTheDocument();
    expect(screen.getByText(/Calculé par tes cartes/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Statut de la fiche' })).not.toBeInTheDocument();
    expect(useAppStore.getState().fiches[0]!.status).toBe('a_revoir');
  });

  it('keeps the picker without cards, or when they are all set aside', () => {
    resetStore({ ...data, cards: cardsAt(4).map((c) => ({ ...c, suspended: true })) });
    open('/fiches/f1');
    expect(screen.getByRole('group', { name: 'Statut de la fiche' })).toBeInTheDocument();
  });

  it('says that the cards will decide while less than half of them were seen', () => {
    resetStore({ ...data, cards: [...cardsAt(0, 1), ...cardsAt(0).map((c, i) => ({ ...c, id: `n${i}`, review: undefined }))] });
    open('/fiches/f1');
    expect(screen.getByText('À revoir')).toBeInTheDocument();
    expect(screen.getByText('Calculé par tes cartes dès que tu en auras vu la moitié')).toBeInTheDocument();
  });

  it('shows on the subject and on the level 1 of the chapter', () => {
    open('/matieres/maths');
    expect(screen.getByRole('link', { name: /^Formes indéterminées/ })).toHaveTextContent('Maîtrisée');
    expect(screen.getByRole('link', { name: /^Ch1 – Limites/ })).toHaveTextContent('Niv. 1');
  });

  it('shows on the chapter', () => {
    open('/chapitres/ch1');
    expect(screen.getByRole('link', { name: /Formes indéterminées/ })).toHaveTextContent('Maîtrisée');
    expect(screen.getByText(/Niveau 1 automatique/)).toBeInTheDocument();
  });

  it('counts on the home screen, in the revisions and in the list of subjects', async () => {
    open('/cours');
    await courseHomeShown();
    // « À revoir : 0 fiche sur 1 », and the line of the fiche says « Maîtrisée ».
    expect(screen.getByText('fiche', { selector: 'span' }).parentElement).toHaveTextContent('0fiche');
    expect(screen.getByRole('link', { name: 'Formes indéterminées' }).closest('li')).toHaveTextContent('Maîtrisée');
  });

  it('counts in the list of subjects', () => {
    open('/matieres');
    expect(screen.getByRole('link', { name: /Maths Coef\./ })).not.toHaveTextContent('à revoir');
  });

  it('counts in the Planning and in the preparation of a DS', () => {
    open('/echeances');
    expect(screen.getByText('1 fiche sur 1 maîtrisée')).toBeInTheDocument();
  });

  it('is what Claude reads', () => {
    for (const text of [buildChatContext(data, today), buildCoachRequest('ce-soir', data, today), listItems(data, 'fiches').join('\n')]) {
      expect(text).toMatch(/f1 : Formes indéterminées .*maîtrisée/);
      expect(text).not.toMatch(/f1 : Formes indéterminées .*à revoir/);
    }
    for (const text of [listItems(data, 'chapters').join('\n'), buildChatContext(data, today)]) expect(text).toMatch(/ch1 : .*niveau 1 .*\(automatique\)/);
    for (const text of [buildActivityReport(data, today).join('\n'), eveningReview(data, today).join('\n')]) expect(text).toMatch(/1\/1 fiche maîtrisée/);
  });
});

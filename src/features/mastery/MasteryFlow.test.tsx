import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { useAppStore } from '../../store/useAppStore';
import { useToastStore } from '../../ui/toast';
import { makeChapter, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { startTimer, writeTimer } from '../study/timer';
import { setStudyTimer } from '../study/useStudyTimer';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const maths = makeSubject({ id: 'maths', name: 'Maths', color: '#3366CC' });
const chapter = makeChapter({ id: 'ch-1', subjectId: 'maths', title: 'Suites', number: 1 });
const chapterOf = () => useAppStore.getState().chapters[0]!;

describe('mastery level of a chapter (P2-M19)', () => {
  beforeEach(() => resetStore({ subjects: [maths], chapters: [chapter] }));

  it('asks for the type of the subject first, with the suggestion pre-ticked, then shows the scientific words', () => {
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Niveau de maîtrise' });
    expect(within(card).getByText(/De quel type est cette matière/)).toBeInTheDocument();
    const kinds = within(card).getByRole('group', { name: 'Type de la matière Maths' });
    expect(within(kinds).getByRole('button', { name: /Scientifique/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(kinds).getByRole('button', { name: /Littéraire/ })).toHaveAttribute('aria-pressed', 'false');
    expect(within(card).queryByRole('group', { name: 'Niveau de maîtrise du chapitre' })).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: 'Valider' }));
    expect(useAppStore.getState().subjects[0]).toMatchObject({ kind: 'scientifique' });
    const picker = within(card).getByRole('group', { name: 'Niveau de maîtrise du chapitre' });
    expect(within(card).getByText('Pas encore évalué')).toBeInTheDocument();
    fireEvent.click(within(picker).getByRole('button', { name: 'Niveau 3 – Approfondissement' }));
    expect(chapterOf().level).toBe(3);
    expect(within(card).getByText('Niveau 3 – Approfondissement')).toBeInTheDocument();
    expect(chapterOf().status).toBe('a_revoir');
  });

  it('proposes nothing for a subject it cannot place, and lets the user choose', () => {
    resetStore({ subjects: [makeSubject({ id: 'maths', name: 'EPS' })], chapters: [chapter] });
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Niveau de maîtrise' });
    expect(within(card).getByRole('button', { name: 'Valider' })).toBeDisabled();
    fireEvent.click(within(card).getByRole('button', { name: /Littéraire/ }));
    fireEvent.click(within(card).getByRole('button', { name: 'Valider' }));
    expect(useAppStore.getState().subjects[0]?.kind).toBe('litteraire');
  });

  it('words the literary levels and removes the level on request', () => {
    resetStore({ subjects: [makeSubject({ id: 'maths', name: 'Philosophie', kind: 'litteraire' })], chapters: [chapter] });
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Niveau de maîtrise' });
    fireEvent.click(within(card).getByRole('button', { name: 'Niveau 3 – Bien (forme bien, contenu bien à moyen)' }));
    expect(chapterOf().level).toBe(3);
    expect(within(card).getByText('Niveau 3 – Bien (forme bien, contenu bien à moyen)')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Niveau 0 – Sujet et connaissances non appris' }));
    expect(chapterOf().level).toBe(0);
    fireEvent.click(within(card).getByRole('button', { name: 'Retirer le niveau' }));
    expect(chapterOf()).not.toHaveProperty('level');
    expect(within(card).getByText('Pas encore évalué')).toBeInTheDocument();
  });

  it('shows the derived level 1 when all the fiches are mastered, and drops it when one is not', () => {
    resetStore({
      subjects: [{ ...maths, kind: 'scientifique' }],
      chapters: [chapter],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', chapterId: 'ch-1', status: 'maitrise' }), makeFiche({ id: 'f2', subjectId: 'maths', chapterId: 'ch-1', status: 'maitrise' })],
    });
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Niveau de maîtrise' });
    expect(within(card).getByText('Niveau 1 – Cours appris')).toBeInTheDocument();
    expect(within(card).getByText(/Niveau 1 automatique/)).toBeInTheDocument();
    // Nothing derived is stored, and a level under the automatic one cannot be chosen.
    expect(chapterOf()).not.toHaveProperty('level');
    expect(within(card).getByRole('button', { name: 'Niveau 0 – Pas encore appris' })).toBeDisabled();

    act(() => useAppStore.getState().upsertFiche({ ...useAppStore.getState().fiches[1]!, status: 'moyen' }));
    expect(within(card).getByText('Pas encore évalué')).toBeInTheDocument();
    expect(within(card).queryByText(/Niveau 1 automatique/)).not.toBeInTheDocument();
  });

  it('keeps a level entered by hand above the derived one', () => {
    resetStore({
      subjects: [{ ...maths, kind: 'scientifique' }],
      chapters: [{ ...chapter, level: 3 }],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', chapterId: 'ch-1', status: 'maitrise' })],
    });
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Niveau de maîtrise' });
    expect(within(card).getByText('Niveau 3 – Approfondissement')).toBeInTheDocument();
    expect(within(card).queryByText(/automatique/)).not.toBeInTheDocument();
  });

  it('changes the kind of the subject without touching the levels, only the words', () => {
    resetStore({ subjects: [{ ...maths, kind: 'scientifique' }], chapters: [{ ...chapter, level: 2 }] });
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Niveau de maîtrise' });
    expect(within(card).getByText('Niveau 2 – Exercices de base faits ou commencés')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: /Matière scientifique · changer/ }));
    fireEvent.click(within(card).getByRole('button', { name: /Littéraire/ }));
    fireEvent.click(within(card).getByRole('button', { name: 'Valider' }));
    expect(useAppStore.getState().subjects[0]?.kind).toBe('litteraire');
    expect(chapterOf().level).toBe(2);
    expect(within(card).getByText('Niveau 2 – Moyen')).toBeInTheDocument();
  });

  it('shows the level alone on the subject page, « Non évalué » without one', () => {
    resetStore({
      subjects: [{ ...maths, kind: 'scientifique' }],
      chapters: [{ ...chapter, level: 2, status: 'moyen' }, makeChapter({ id: 'ch-2', subjectId: 'maths', number: 2, title: 'Limites' })],
    });
    renderAt('/matieres/maths');
    const list = screen.getByRole('region', { name: 'Chapitres' });
    const first = within(list).getByRole('link', { name: /Ch1 – Suites/ });
    expect(within(first).getByText('Niv. 2')).toBeInTheDocument();
    expect(within(first).queryByText('Moyen')).not.toBeInTheDocument();
    expect(within(within(list).getByRole('link', { name: /Ch2 – Limites/ })).getByText('Non évalué')).toBeInTheDocument();
    expect(within(list).queryByText('À revoir')).not.toBeInTheDocument();
  });

  it('shows the level of a chapter in the Planning', () => {
    resetStore({
      subjects: [{ ...maths, kind: 'scientifique' }],
      chapters: [{ ...chapter, level: 4 }],
      deadlines: [{ id: 'ds', subjectId: 'maths', title: 'DS suites', type: 'DS', date: '2099-12-14', weight: 2, ficheIds: [], chapterIds: ['ch-1'] }],
    });
    renderAt('/planning');
    expect(screen.getByText('Niv. 4')).toBeInTheDocument();
  });
});

describe('« N chapitres à évaluer » in Matières (P2-M27)', () => {
  const ch = (n: number, extra = {}) => makeChapter({ id: `ch-${n}`, subjectId: 'maths', number: n, title: `Titre ${n}`, ...extra });
  beforeEach(() => {
    localStorage.clear();
    useToastStore.setState({ toast: null });
    resetStore({
      subjects: [{ ...maths, kind: 'scientifique' }],
      chapters: [ch(1, { status: 'maitrise' }), ch(2, { level: 0 }), ch(3)],
    });
  });

  it('lists the chapters without a level, recalls the old status, rates in one tap and can be undone', () => {
    renderAt('/matieres');
    const card = screen.getByRole('region', { name: '2 chapitres à évaluer' });
    expect(within(card).getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual(['Niveau de Ch1 – Titre 1', 'Niveau de Ch3 – Titre 3']);
    expect(within(card).getByText('Avant, tu avais mis : maîtrisé')).toBeInTheDocument();
    expect(within(card).getByText(/^0 pas appris · 1 cours appris/)).toBeInTheDocument();
    // Nothing is converted: no button is pressed.
    expect(within(card).queryByRole('button', { pressed: true })).not.toBeInTheDocument();

    fireEvent.click(within(within(card).getByRole('group', { name: 'Niveau de Ch1 – Titre 1' })).getByRole('button', { name: /^Niveau 2/ }));
    expect(chapterOf()).toMatchObject({ level: 2, status: 'maitrise' });
    expect(screen.getByRole('region', { name: '1 chapitre à évaluer' })).toBeInTheDocument();
    act(() => useToastStore.getState().toast!.action!.run());
    expect(chapterOf()).not.toHaveProperty('level');

    fireEvent.click(within(screen.getByRole('group', { name: 'Niveau de Ch1 – Titre 1' })).getByRole('button', { name: /^Niveau 2/ }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Niveau de Ch3 – Titre 3' })).getByRole('button', { name: /^Niveau 0/ }));
    expect(screen.queryByRole('region', { name: /à évaluer/ })).not.toBeInTheDocument();
  });

  it('shows five lines at first, and stays folded on this device', () => {
    resetStore({ subjects: [maths], chapters: [1, 2, 3, 4, 5, 6, 7].map((n) => ch(n)) });
    const { unmount } = renderAt('/matieres');
    expect(screen.getAllByRole('group', { name: /^Niveau de/ })).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 2 autres' }));
    expect(screen.getAllByRole('group', { name: /^Niveau de/ })).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: '7 chapitres à évaluer' }));
    expect(screen.queryByRole('group', { name: /^Niveau de/ })).not.toBeInTheDocument();
    unmount();
    renderAt('/matieres');
    expect(screen.getByRole('button', { name: '7 chapitres à évaluer' })).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('type of subject in the subject form (P2-M19)', () => {
  beforeEach(() => resetStore());

  it('pre-ticks the suggestion from the name and saves it', () => {
    renderAt('/matieres');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle matière/ })[0]);
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Histoire-Géo' } });
    const kinds = screen.getByRole('group', { name: 'Type de matière' });
    expect(within(kinds).getByRole('button', { name: /Littéraire/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la matière' }));
    expect(useAppStore.getState().subjects[0]).toMatchObject({ name: 'Histoire-Géo', kind: 'litteraire' });
  });

  it('keeps the choice of the user over the suggestion, and leaves the kind empty when nothing is clear', () => {
    renderAt('/matieres');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle matière/ })[0]);
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Maths' } });
    fireEvent.click(within(screen.getByRole('group', { name: 'Type de matière' })).getByRole('button', { name: /Littéraire/ }));
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Maths expertes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la matière' }));
    expect(useAppStore.getState().subjects[0]?.kind).toBe('litteraire');

    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle matière/ })[0]);
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'EPS' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la matière' }));
    expect(useAppStore.getState().subjects.find((s) => s.name === 'EPS')).not.toHaveProperty('kind');
  });
});

describe('practice exams of a literary subject (P2-M19)', () => {
  const histoire = makeSubject({ kind: 'litteraire' });
  const ch = makeChapter({ id: 'ch-1', subjectId: 'histoire', title: 'Guerre froide', number: 3, level: 2 });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T17:00:00'));
    resetStore({ subjects: [histoire], chapters: [ch] });
    useToastStore.setState({ toast: null });
    setStudyTimer(null);
  });
  afterEach(() => {
    setStudyTimer(null);
    vi.useRealTimers();
  });

  it('lists the practice exams of the chapter with date, duration, level and note, and never a time of day', () => {
    useAppStore.setState({
      studySessions: [
        makeSession({ id: 'a', type: 'entrainement', chapterId: 'ch-1', date: '2026-11-20', start: '18:41', durationMin: 90, level: 2, note: 'Plan à revoir' }),
        makeSession({ id: 'b', type: 'entrainement', chapterId: 'ch-1', date: '2026-11-28', start: '19:07', durationMin: 120 }),
        makeSession({ id: 'c', type: 'cours', chapterId: 'ch-1', date: '2026-11-29', start: '10:33' }),
      ],
    });
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Entraînements' });
    expect(within(card).getByText(/2 entraînements · 3 h 30/)).toBeInTheDocument();
    expect(within(card).getByText(/dernier niveau noté : Niveau 2 – Moyen/)).toBeInTheDocument();
    expect(within(card).getByText('Plan à revoir')).toBeInTheDocument();
    expect(within(card).getByText('Niv. 2')).toBeInTheDocument();
    expect(within(card).getByText('Pas noté')).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/18:41|19:07|10:33/);
  });

  it('adds a practice exam by hand with its level and note, then offers to move the chapter to that level', () => {
    renderAt('/chapitres/ch-1');
    const card = screen.getByRole('region', { name: 'Entraînements' });
    fireEvent.click(within(card).getByRole('button', { name: /Ajouter/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Ajouter du temps' });
    expect(within(dialog).getByLabelText(/Chapitre ou fiche/)).toHaveValue('chapter:ch-1');
    fireEvent.change(within(dialog).getByLabelText('Durée (min)'), { target: { value: '120' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Niveau 3 – Bien (forme bien, contenu bien à moyen)' }));
    fireEvent.change(within(dialog).getByLabelText('Note (forme, contenu)'), { target: { value: '  Forme bien, contenu moyen  ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(useAppStore.getState().studySessions).toEqual([
      expect.objectContaining({ type: 'entrainement', chapterId: 'ch-1', durationMin: 120, level: 3, note: 'Forme bien, contenu moyen' }),
    ]);
    // Never automatic: the chapter keeps its level until the proposal is accepted.
    expect(chapterOf().level).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: 'Mettre le chapitre au niveau 3' }));
    expect(chapterOf().level).toBe(3);
  });

  it('does not offer the rating for another type, and drops it when the type changes', () => {
    renderAt('/chapitres/ch-1');
    fireEvent.click(within(screen.getByRole('region', { name: 'Entraînements' })).getByRole('button', { name: /Ajouter/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Ajouter du temps' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Niveau 4 – Excellent (forme et contenu excellents)' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cours' }));
    expect(within(dialog).queryByLabelText('Note (forme, contenu)')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studySessions[0]).toMatchObject({ type: 'cours' });
    expect(useAppStore.getState().studySessions[0]).not.toHaveProperty('level');
  });

  it('corrects the rating of an existing practice exam', () => {
    useAppStore.setState({ studySessions: [makeSession({ id: 'a', type: 'entrainement', chapterId: 'ch-1', level: 1, note: 'Peu de contenu' })] });
    renderAt('/chapitres/ch-1');
    fireEvent.click(within(screen.getByRole('region', { name: 'Entraînements' })).getByRole('button', { name: /Peu de contenu/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Corriger la session' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Niveau 2 – Moyen' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studySessions[0]).toMatchObject({ level: 2, note: 'Peu de contenu' });
  });

  it('asks to rate right after the timer stops on a practice exam, and lets it be skipped', () => {
    writeTimer(startTimer({ subjectId: 'histoire', chapterId: 'ch-1', type: 'entrainement' }, Date.now() - 95 * 60_000));
    renderAt('/chapitres/ch-1');
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter et enregistrer' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Noter cet entraînement' });
    expect(useAppStore.getState().studySessions).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Niveau 4 – Excellent (forme et contenu excellents)' }));
    fireEvent.change(within(dialog).getByLabelText('Note (forme, contenu)'), { target: { value: 'Très bon' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studySessions[0]).toMatchObject({ level: 4, note: 'Très bon', durationMin: 95 });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(useToastStore.getState().toast?.action?.label).toBe('Mettre le chapitre au niveau 4');
  });

  it('keeps the session when the rating is left for later, and asks nothing for another type or a scientific subject', () => {
    writeTimer(startTimer({ subjectId: 'histoire', chapterId: 'ch-1', type: 'entrainement' }, Date.now() - 30 * 60_000));
    renderAt('/chapitres/ch-1');
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter et enregistrer' }));
    fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Noter cet entraînement' })).getByRole('button', { name: 'Plus tard' }));
    expect(useAppStore.getState().studySessions[0]).not.toHaveProperty('level');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    writeTimer(startTimer({ subjectId: 'histoire', chapterId: 'ch-1', type: 'cours' }, Date.now() - 30 * 60_000));
    act(() => setStudyTimer(startTimer({ subjectId: 'histoire', chapterId: 'ch-1', type: 'cours' }, Date.now() - 30 * 60_000)));
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter et enregistrer' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    resetStore({ subjects: [{ ...histoire, kind: 'scientifique' }], chapters: [ch] });
    act(() => setStudyTimer(startTimer({ subjectId: 'histoire', chapterId: 'ch-1', type: 'entrainement' }, Date.now() - 30 * 60_000)));
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter et enregistrer' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

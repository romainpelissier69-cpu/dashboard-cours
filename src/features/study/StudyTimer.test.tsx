import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import { useAppStore } from '../../store/useAppStore';
import { makeChapter, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { pauseTimer, readTimer, startTimer, TIMER_KEY, writeTimer } from './timer';
import { setStudyTimer } from './useStudyTimer';

const NOW = new Date('2026-11-30T17:00:00');
const MIN = 60_000;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

function advance(ms: number) {
  act(() => {
    vi.setSystemTime(Date.now() + ms);
    window.dispatchEvent(new Event('focus'));
  });
}

describe('study timer (P2-M18)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    resetStore({ subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', color: '#3366CC' })], fiches: [makeFiche({ id: 'japon', title: 'Le Japon' })] });
    setStudyTimer(null);
  });
  afterEach(() => {
    setStudyTimer(null);
    vi.useRealTimers();
  });

  it('starts in one tap with the last subject, and keeps the timer in its own key (P2-M28, criterion 8)', async () => {
    useAppStore.setState({ studySessions: [makeSession({ subjectId: 'maths', date: '2026-11-28' })] });
    renderAt('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Chronomètre' });
    expect(within(card).getByRole('combobox', { name: 'Matière' })).toHaveDisplayValue('Maths');
    fireEvent.click(within(card).getByRole('button', { name: 'Je bosse' }));
    expect(readTimer()).toEqual({ subjectId: 'maths', type: 'exercices', startedAt: NOW.getTime(), runningSince: NOW.getTime(), elapsedMs: 0 });
    expect(within(card).getByRole('button', { name: /Pause/ })).toBeInTheDocument();
    // Never in the data store, nor in its exports.
    expect(localStorage.getItem('dashboard-cours:v1') ?? '').not.toContain('exercices');
  });

  it('changes the subject in one gesture, before and while working; the rest is folded (P2-M28)', async () => {
    renderAt('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Chronomètre' });
    const pick = (subjectId: string) => fireEvent.change(within(card).getByRole('combobox', { name: 'Matière' }), { target: { value: subjectId } });
    pick('histoire');
    fireEvent.click(within(card).getByRole('button', { name: 'Je bosse' }));
    expect(readTimer()).toMatchObject({ subjectId: 'histoire', type: 'exercices' });

    expect(within(card).queryByRole('group', { name: 'Type' })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Préciser' }));
    // Flashcards are counted by themselves: not a type to choose.
    expect(within(within(card).getByRole('group', { name: 'Type' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cours', 'Exercices', 'Fiche', 'Entraînement']);
    fireEvent.click(within(card).getByRole('button', { name: 'Entraînement' }));
    fireEvent.change(within(card).getByLabelText('Chapitre ou fiche (facultatif)'), { target: { value: 'fiche:japon' } });
    expect(readTimer()).toMatchObject({ subjectId: 'histoire', ficheId: 'japon', type: 'entrainement' });
    advance(20 * MIN);
    pick('maths');
    // The time spent follows; the fiche of another subject does not.
    expect(readTimer()).toEqual({ subjectId: 'maths', type: 'entrainement', startedAt: NOW.getTime(), runningSince: NOW.getTime(), elapsedMs: 0 });

    fireEvent.click(within(card).getByRole('button', { name: /Arrêter/ }));
    expect(useAppStore.getState().studySessions).toEqual([expect.objectContaining({ subjectId: 'maths', type: 'entrainement', durationMin: 20 })]);
    // Afterwards too: the line of the session that just ended.
    fireEvent.click(within(card).getByRole('button', { name: /Dernière session : Maths · Entraînement · 20 min/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Corriger la session' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Exercices' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studySessions[0]).toMatchObject({ type: 'exercices', durationMin: 20 });
  });

  it('survives a reload, loses no time with a pause, and becomes a session on stop', async () => {
    writeTimer(startTimer({ subjectId: 'histoire', ficheId: 'japon', type: 'fiche' }, NOW.getTime() - 25 * MIN));
    renderAt('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Chronomètre' });
    expect(within(card).getByRole('img', { name: 'Chronomètre : 25:00' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Préciser : Fiche · Le Japon' })).toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: /Pause/ }));
    advance(60 * MIN);
    expect(within(card).getByRole('img', { name: 'Chronomètre : 25:00, en pause' })).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: /Reprendre/ }));
    advance(5 * MIN);
    fireEvent.click(within(card).getByRole('button', { name: /Arrêter/ }));

    expect(localStorage.getItem(TIMER_KEY)).toBeNull();
    expect(useAppStore.getState().studySessions).toEqual([
      expect.objectContaining({ date: '2026-11-30', start: '16:35', durationMin: 30, subjectId: 'histoire', ficheId: 'japon', type: 'fiche' }),
    ]);
    // Checking the fiche as revised is offered, never automatic.
    expect(useAppStore.getState().fiches[0]).not.toHaveProperty('reviewedOn');
    fireEvent.click(screen.getByRole('button', { name: 'Cocher la fiche' }));
    expect(useAppStore.getState().fiches[0]?.reviewedOn).toEqual(['2026-11-30']);
  });

  it('shows a bar on the other screens while it exists, with pause and stop', () => {
    writeTimer(startTimer({ subjectId: 'maths', type: 'cours' }, NOW.getTime() - 3 * MIN));
    renderAt('/matieres');
    const bar = screen.getByRole('region', { name: 'Chronomètre en cours' });
    expect(within(bar).getByRole('link', { name: /Maths, 03:00/ })).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole('button', { name: 'Mettre en pause' }));
    expect(readTimer()?.runningSince).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Arrêter et enregistrer' }));
    expect(useAppStore.getState().studySessions).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Chronomètre en cours' })).not.toBeInTheDocument();
  });

  it('sees the timer started in another tab', async () => {
    renderAt('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Chronomètre' });
    expect(within(card).queryByRole('button', { name: /Pause/ })).not.toBeInTheDocument();
    act(() => {
      writeTimer(startTimer({ subjectId: 'maths', type: 'cours' }, NOW.getTime()));
      window.dispatchEvent(new StorageEvent('storage', { key: TIMER_KEY }));
    });
    expect(within(card).getByRole('button', { name: /Pause/ })).toBeInTheDocument();
  });

  it('asks before saving a timer forgotten for more than 4 hours, and lets the duration be corrected', async () => {
    writeTimer(startTimer({ subjectId: 'maths', type: 'cours' }, NOW.getTime() - 5 * 60 * MIN));
    renderAt('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getByRole('button', { name: /Arrêter/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Chronomètre oublié ?' });
    expect(within(dialog).getByText(/Il affiche 5 h\./)).toBeInTheDocument();
    expect(readTimer()?.runningSince).toBeNull();
    fireEvent.change(within(dialog).getByLabelText('Durée à enregistrer (min)'), { target: { value: '90' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studySessions.map((s) => s.durationMin)).toEqual([90]);
    expect(readTimer()).toBeNull();
  });

  it('saves nothing under a minute', async () => {
    writeTimer(pauseTimer(startTimer({ subjectId: 'maths', type: 'cours' }, NOW.getTime()), NOW.getTime() + 20_000));
    renderAt('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getByRole('button', { name: /Arrêter/ }));
    expect(useAppStore.getState().studySessions).toEqual([]);
    expect(readTimer()).toBeNull();
  });
});

describe('time revised (P2-M18)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    resetStore({ subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', color: '#3366CC' })] });
  });
  afterEach(() => vi.useRealTimers());

  it('adds forgotten time by hand: it appears in the week, per subject and in the summary', async () => {
    renderAt('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getByRole('button', { name: /Saisir à la main/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Ajouter du temps' });
    fireEvent.click(within(dialog).getByRole('button', { name: '45 min' }));
    fireEvent.change(within(dialog).getByLabelText('Matière'), { target: { value: 'maths' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Exercices' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(useAppStore.getState().studySessions).toEqual([
      expect.objectContaining({ date: '2026-11-30', durationMin: 45, subjectId: 'maths', type: 'exercices' }),
    ]);
    const week = screen.getByRole('region', { name: 'Cette semaine' });
    const chart = within(week).getByRole('list', { name: /Temps de révision par jour/ });
    expect(within(chart).getByLabelText('Lundi 30 novembre 2026 : 45 min')).toBeInTheDocument();
    expect(within(week).getByRole('progressbar', { name: 'Maths : 45 min' })).toBeInTheDocument();
    expect(within(week).getByText('45 min sur 1 jour (1 session).')).toBeInTheDocument();
    expect(within(week).getByRole('button', { name: 'Corriger : Maths · Exercices · 45 min' })).toBeInTheDocument();
  });

  it('corrects and deletes a session', async () => {
    resetStore({ subjects: [makeSubject()], studySessions: [makeSession({ durationMin: 30 })] });
    renderAt('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getByRole('button', { name: 'Corriger : Histoire · Cours · 30 min' }));
    let dialog = screen.getByRole('alertdialog', { name: 'Corriger la session' });
    fireEvent.change(within(dialog).getByLabelText('Durée (min)'), { target: { value: '50' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studySessions).toEqual([makeSession({ durationMin: 50 })]);

    fireEvent.click(screen.getByRole('button', { name: 'Corriger : Histoire · Cours · 50 min' }));
    dialog = screen.getByRole('alertdialog', { name: 'Corriger la session' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer la session' }));
    expect(useAppStore.getState().studySessions).toEqual([]);
  });

  it('never shows the start time of a session (durations only)', async () => {
    resetStore({ subjects: [makeSubject()], studySessions: [makeSession({ start: '18:07', durationMin: 25 })] });
    const { container } = renderAt('/cours');
    await courseHomeShown();
    expect(container.textContent).toContain('25 min');
    expect(container.textContent).not.toMatch(/18[:h]07/);
  });

  it('refuses a duration that is not a whole number of minutes', async () => {
    renderAt('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getByRole('button', { name: /Saisir à la main/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Ajouter du temps' });
    fireEvent.change(within(dialog).getByLabelText('Durée (min)'), { target: { value: '0' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Une durée entière');
    expect(useAppStore.getState().studySessions).toEqual([]);
  });

  it('shows the time spent on a fiche and a chapter, and starts the timer on it', () => {
    resetStore({
      subjects: [makeSubject()],
      chapters: [makeChapter({ id: 'ch-1', title: 'Asie' })],
      fiches: [makeFiche({ id: 'japon', title: 'Le Japon', chapterId: 'ch-1' })],
      studySessions: [makeSession({ id: 'a', ficheId: 'japon', durationMin: 40 }), makeSession({ id: 'b', chapterId: 'ch-1', durationMin: 30 })],
    });
    const { unmount } = renderAt('/fiches/japon');
    expect(screen.getByText(/40 min chronométrées/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Chronométrer/ }));
    expect(readTimer()).toMatchObject({ subjectId: 'histoire', ficheId: 'japon', type: 'fiche' });
    expect(screen.queryByRole('button', { name: /Chronométrer/ })).not.toBeInTheDocument();
    setStudyTimer(null);
    unmount();
    renderAt('/chapitres/ch-1');
    expect(screen.getByText(/1 h 10 chronométrées/)).toBeInTheDocument();
  });

  it('adds a « Temps révisé » line to the day view of the agenda, without any time of day', () => {
    resetStore({ subjects: [makeSubject()], studySessions: [makeSession({ start: '18:07', durationMin: 80, type: 'exercices' })] });
    renderAt('/agenda?vue=jour&date=2026-11-30');
    const line = screen.getByRole('region', { name: 'Temps révisé' });
    expect(line).toHaveTextContent('Temps révisé : 1 h 20');
    expect(line).toHaveTextContent('Histoire · Exercices · 1 h 20');
    expect(line.textContent).not.toMatch(/18[:h]07/);
  });
});

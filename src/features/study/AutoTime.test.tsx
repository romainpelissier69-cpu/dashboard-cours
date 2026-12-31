// Time counted by itself, on the real pages (P2-M28). The rules are in autoTimer.test.ts.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import { useAppStore } from '../../store/useAppStore';
import { makeCard, makeChapter, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { startAutoTime } from './autoTime';
import { AUTO_TIMER_KEY } from './autoTimer';
import { startTimer } from './timer';
import { setStudyTimer } from './useStudyTimer';

const NOW = new Date('2026-12-07T17:00:00');
const MIN = 60_000;

let hidden = false;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

/** Reads for some minutes: a scroll every minute. */
function read(minutes: number) {
  for (let i = 0; i < minutes; i++) {
    act(() => void vi.advanceTimersByTime(MIN));
    fireEvent.scroll(window);
  }
}

function setHidden(value: boolean) {
  hidden = value;
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
}

const sessions = () => useAppStore.getState().studySessions.map(({ id: _id, date: _date, start: _start, ...rest }) => (void [_id, _date, _start], rest));

describe('time counted by itself, on the pages (P2-M28)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    hidden = false;
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    localStorage.removeItem(AUTO_TIMER_KEY);
    setStudyTimer(null);
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [makeChapter({ id: 'ch', subjectId: 'maths', title: 'Suites', contentMd: '## Suites' }), makeChapter({ id: 'vide', subjectId: 'maths', contentMd: '' })],
      fiches: [makeFiche({ id: 'limites', subjectId: 'maths', chapterId: 'ch', title: 'Limites', contentMd: '## Limites' })],
      cards: [makeCard({ id: 'c1', subjectId: 'maths', ficheId: 'limites' }), makeCard({ id: 'c2', subjectId: 'maths', ficheId: 'limites' })],
      settings: { ...useAppStore.getState().settings, lastExportAt: '2026-12-06' },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'visibilityState');
    setStudyTimer(null);
    localStorage.removeItem(AUTO_TIMER_KEY);
  });

  it('counts the reading of a fiche, then of its full screen, as one session, without a word', () => {
    const { unmount } = renderAt('/fiches/limites');
    read(4);
    expect(sessions()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Plein écran' }));
    expect(sessions()).toEqual([{ subjectId: 'maths', ficheId: 'limites', type: 'fiche', durationMin: 4, auto: true }]);
    read(2);
    unmount();
    expect(sessions()).toEqual([{ subjectId: 'maths', ficheId: 'limites', type: 'fiche', durationMin: 6, auto: true }]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    renderAt('/fiches/limites');
    expect(screen.getByText(/6 min chronométrées/)).toBeInTheDocument();
  });

  it('counts the course of a chapter, and stops while the phone is locked', () => {
    const { unmount } = renderAt('/chapitres/ch');
    read(3);
    setHidden(true);
    // Recorded as soon as the page is hidden: the phone may close the app.
    expect(sessions()).toEqual([{ subjectId: 'maths', chapterId: 'ch', type: 'cours', durationMin: 3, auto: true }]);
    act(() => void vi.advanceTimersByTime(40 * MIN));
    setHidden(false);
    read(2);
    unmount();
    expect(sessions()[0]).toMatchObject({ durationMin: 5 });
  });

  it('counts nothing in the editor, on a list, on an empty course, nor with the timer started by hand', () => {
    const editor = renderAt('/fiches/limites');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    read(5);
    editor.unmount();
    for (const path of ['/matieres/maths', '/chapitres/vide']) {
      const page = renderAt(path);
      read(5);
      page.unmount();
    }
    const page = renderAt('/chapitres/ch');
    act(() => setStudyTimer({ ...startTimer({ subjectId: 'maths', type: 'exercices' }, Date.now()), runningSince: null }));
    read(5);
    act(() => setStudyTimer(null));
    read(2);
    page.unmount();
    expect(sessions()).toEqual([{ subjectId: 'maths', chapterId: 'ch', type: 'cours', durationMin: 2, auto: true }]);
  });

  it('is turned off in the settings, on this device only', () => {
    const settings = renderAt('/parametres');
    const toggle = screen.getByRole('switch', { name: /Compter le temps tout seul/ });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(localStorage.getItem('dashboard-cours:v1') ?? '').not.toContain('"off"');
    settings.unmount();
    const page = renderAt('/fiches/limites');
    read(5);
    page.unmount();
    expect(sessions()).toEqual([]);
  });

  it('is never what « Annuler » undoes, and is not lost with it', () => {
    renderAt('/fiches/limites');
    read(4);
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(useAppStore.getState().fiches).toEqual([]);
    expect(sessions()).toEqual([{ subjectId: 'maths', type: 'fiche', durationMin: 4, auto: true }]);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(useAppStore.getState().fiches).toHaveLength(1);
    expect(useAppStore.getState().cards).toHaveLength(2);
    expect(sessions()).toEqual([{ subjectId: 'maths', ficheId: 'limites', type: 'fiche', durationMin: 4, auto: true }]);
  });

  it('counts one minute at most for a card, and records the session when it is left', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const { unmount } = renderAt('/cartes');
    await screen.findByRole('button', { name: /Voir la réponse/ });
    const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);
    wait(5 * MIN);
    fireEvent.click(screen.getByRole('button', { name: /Voir la réponse/ }));
    wait(1000);
    fireEvent.click(screen.getByRole('button', { name: /^Su/ }));
    expect(sessions()).toEqual([]);
    unmount();
    expect(sessions()).toEqual([{ subjectId: 'maths', type: 'cartes', durationMin: 1, auto: true }]);
    expect(useAppStore.getState().cards.filter((card) => card.review)).toHaveLength(1);
  });

  it('records at launch what the closed app left, and corrects like another session', async () => {
    localStorage.setItem(
      AUTO_TIMER_KEY,
      JSON.stringify({ counts: [{ subjectId: 'maths', type: 'fiche', ficheId: 'limites', date: '2026-12-06', start: '21:10', ms: 7 * MIN, recorded: 0 }] }),
    );
    startAutoTime();
    expect(useAppStore.getState().studySessions).toEqual([expect.objectContaining({ date: '2026-12-06', durationMin: 7, auto: true })]);
    resetStore({ subjects: useAppStore.getState().subjects, studySessions: [makeSession({ id: 'auto', subjectId: 'maths', date: '2026-12-07', durationMin: 7, type: 'fiche', auto: true })] });
    renderAt('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getByRole('button', { name: 'Corriger : Maths · Fiche · 7 min' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Corriger la session' });
    expect(dialog).toHaveTextContent('Temps compté tout seul.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer la session' }));
    expect(sessions()).toEqual([]);
  });
});

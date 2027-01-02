import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, todayLocal } from '../../lib/dates';
import { NO_NAME_KEY, useDevicePrefs } from '../../lib/devicePrefs';
import { setFirstName } from '../../store/firstName';
import { useAppStore } from '../../store/useAppStore';
import { makeSleepLog, makeScreenTime, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { createEmptyData } from '../../store/data';
import { Banner } from './Banner';
import { FillBar } from './FillBar';
import { RhythmGrid } from './RhythmGrid';
import { todayList } from './today';

const today = todayLocal();

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const withTracking = (extra = {}) =>
  resetStore({ subjects: [makeSubject()], settings: { ...createEmptyData().settings, cycleTracking: true }, ...extra });

beforeEach(() => {
  resetStore();
  useDevicePrefs.setState({ noName: false, leftEmpty: null, opening: true });
});
afterEach(() => vi.useRealTimers());

describe('Aujourd’hui', () => {
  it('has the cards of the picture, in its order, and one single title', () => {
    withTracking();
    renderAt('/');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const main = screen.getByRole('main');
    expect(within(main).getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
      'À remplir aujourd’hui',
      'Habitudes',
      'Écran',
      'Sport',
      'Sommeil',
      'Mon arbre',
      'Mon rythme',
      'Les pièces de ta vie',
    ]);
    expect(within(main).getAllByRole('region')).toHaveLength(9);
  });

  it('shows no number that was not entered', () => {
    withTracking();
    renderAt('/');
    for (const name of ['Écran', 'Sport', 'Sommeil', 'Mon arbre', 'Mon rythme', 'Les pièces de ta vie']) {
      expect(screen.getByRole('region', { name }), name).not.toHaveTextContent(/\d/);
    }
  });

  it('opens the entry of the night and of the screen time from their cards, and shows what was entered', async () => {
    withTracking({
      sleepLogs: [makeSleepLog({ date: today, bedtime: '23:10', wakeTime: '07:00' }), makeSleepLog({ id: 's2', date: addDays(today, -1), bedtime: '23:10', wakeTime: '06:00' })],
      screenTimeLogs: [makeScreenTime({ date: today, minutes: 160 })],
    });
    renderAt('/');
    expect(screen.getByRole('region', { name: 'Sommeil' })).toHaveTextContent(/7 h 50moyenne 7 h 20/);
    fireEvent.click(screen.getByRole('button', { name: 'Écran, 2 h 40 aujourd’hui, corriger' }));
    expect(await screen.findByRole('alertdialog', { name: 'Corriger le temps d’écran' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Sommeil, nuit de 7 h 50, corriger' }));
    expect(await screen.findByRole('alertdialog', { name: 'Corriger la nuit' })).toBeInTheDocument();
  });

  it('proposes to set up the courses on an empty account, and always the way to « Focus cours »', () => {
    renderAt('/');
    const bar = screen.getByRole('region', { name: 'À remplir aujourd’hui' });
    expect(within(bar).getByRole('link', { name: 'Installer tes cours' })).toHaveAttribute('href', '/cours');
    expect(within(bar).getByRole('link', { name: 'Focus cours' })).toHaveAttribute('href', '/cours');
  });
});

describe('nothing of daily life in the course area', () => {
  it.each(['/cours', '/cours/agenda', '/planning', '/echeances', '/matieres', '/matieres/histoire', '/cartes'])('%s', async (path) => {
    withTracking({ sleepLogs: [makeSleepLog({ date: today })] });
    renderAt(path);
    await screen.findByRole('heading', { level: 1 });
    const page = screen.queryByRole('main') ?? document.body;
    expect(page.querySelector('[data-banner]')).toBeNull();
    expect(page).not.toHaveTextContent(/À remplir aujourd’hui|Mes? habitudes|Sommeil|Mon arbre|Mon rythme|Les pièces de ta vie/);
  });

  it('no file of the area uses the Aujourd’hui folder', () => {
    const sources = import.meta.glob(
      ['../{course,cards,chapters,copies,deadlines,fiches,planner,reader,revisions,subjects,agenda,study}/**/*.{ts,tsx}', '!**/*.test.*'],
      { query: '?raw', import: 'default', eager: true },
    ) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(40);
    expect(Object.entries(sources).filter(([, code]) => /from '[^']*\/today\//.test(code)).map(([file]) => file)).toEqual([]);
  });
});

describe('banner', () => {
  const now = new Date(2027, 0, 14, 20, 0);
  const show = (props: Partial<Parameters<typeof Banner>[0]> = {}) =>
    render(
      <MemoryRouter>
        <Banner now={now} {...props} />
      </MemoryRouter>,
    );

  it('asks for the first name once, and never again after a refusal', () => {
    show();
    expect(screen.getByText('Jeudi 14 janvier')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Bonsoir\.$/);
    expect(screen.getByRole('link', { name: 'Ajouter ton prénom' })).toHaveAttribute('href', '/parametres#prenom');
    fireEvent.click(screen.getByRole('button', { name: 'Non merci' }));
    expect(screen.queryByRole('link', { name: 'Ajouter ton prénom' })).toBeNull();
    expect(localStorage.getItem(NO_NAME_KEY)).toBe('oui');
  });

  it('greets by name, and counts the day once there is something to count', () => {
    act(() => setFirstName('  Camille  Rose '));
    show({ progress: { done: 2, total: 5, complete: false } });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bonsoir, Camille Rose.');
    expect(screen.getByRole('region')).toHaveTextContent(/2 faites sur 5 aujourd’hui40 %/);
    expect(screen.getByRole('progressbar', { name: 'Ta journée' })).toHaveAttribute('aria-valuenow', '40');
    expect(screen.queryByText('Ta journée se remplira ici.')).toBeNull();
  });

  it('follows the hour without reloading', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 14, 17, 59, 30) });
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bon après-midi.');
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bonsoir.');
  });
});

describe('bar of the day', () => {
  const show = (items: ReturnType<typeof todayList>) =>
    render(
      <MemoryRouter>
        <FillBar items={items} onAction={() => {}} />
      </MemoryRouter>,
    );
  const item = (id: string, done = false) => ({ ...todayList(createEmptyData(), new Date())[0]!, id: id as 'ecran', label: id, done });

  it('says when nothing is proposed, and when everything is done', () => {
    const { unmount } = show([]);
    expect(screen.getByText('Rien à remplir pour l’instant.')).toBeInTheDocument();
    unmount();
    show([item('a', true)]);
    expect(screen.getByText('Tout est rempli.')).toBeInTheDocument();
  });

  it('shows four things at most, then how many more', () => {
    show(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => item(id)));
    expect(within(screen.getByRole('list', { name: 'Ce qu’il reste' })).getAllByRole('link')).toHaveLength(4);
    expect(screen.getByText('+ 2')).toBeInTheDocument();
  });
});

describe('RhythmGrid', () => {
  it('draws twelve weeks up to today, with the level of each known day', () => {
    // Thursday: three days of the last week are still to come.
    const { container } = render(<RhythmGrid today="2027-01-14" days={[{ date: '2027-01-13', level: 3, label: 'Mercredi 13 janvier : 7 sur 9' }]} />);
    const cells = [...container.querySelectorAll<HTMLElement>('[data-date]')];
    expect(cells).toHaveLength(12 * 7 - 3);
    expect(cells[0]).toHaveAttribute('data-date', '2026-10-26');
    expect(cells.at(-1)).toHaveAttribute('data-date', '2027-01-14');
    expect(cells.at(-1)!.className).toContain('ring-primary');
    expect(cells.at(-2)).toHaveAttribute('data-level', '3');
    expect(cells.at(-2)).toHaveAttribute('title', 'Mercredi 13 janvier : 7 sur 9');
    expect(cells.filter((cell) => cell.dataset.level === '0')).toHaveLength(cells.length - 1);
  });
});

it('keeps the choices of this device out of the data', () => {
  useDevicePrefs.getState().setLeftEmpty('2027-01-13');
  expect(JSON.stringify(useAppStore.getState())).not.toContain('2027-01-13');
});
